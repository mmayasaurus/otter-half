// Envelopes and done markers: hooks and actions (spec 3.3, 4.3). The rules live in envelope-logic.ts.
import { useMemo } from 'react';
import { db, newId, now, useCollection, useMe, usePartner, type Doc, type Json } from '@/core/sdk';
import { useToday } from '@/core/services';
import { refKey, type UsRef } from '@/kits/us-common-kit';
import { doneIndex, envelopeIndex } from './envelope-index';
import {
  boxEnvelopes, canOpen, checkEnvelopeSizes, cleanLabel, defaultTellSender, localDayOf, nextOpeningAt, normaliseRule, viewEnvelope,
  ruleOpensAt, type DoneLookup, type EnvelopeEntry, type ViewCtx,
} from './envelope-logic';
import { SealError } from './errors';
import { assertCollection, assertEnvelopeId, safeKey, stampId, strictId } from './ids';
import { MAX_CAS_ATTEMPTS } from './pair-logic';
import { cacheReady, gateNow, isNamed, myId, partnerId, useWakeAt } from './platform';
import type { DoneDoc, Envelope, EnvelopeBox, EnvelopeDoc, MemberId, OpenStampDoc, RevealRule, SealStrength } from './types';

export const DONE = 'us-seal-kit.done';

const doneKey = (ref: UsRef): string => safeKey(refKey(ref));
const doneLookup = (docs: readonly Doc[]): DoneLookup => {
  const index = doneIndex(docs);
  return (ref) => index.get(doneKey(ref));
};

// ---------------------------------------------------------------------------------------------------- hooks

/** Both the moment and the local day come from the gate clock, so moving the phone's clock opens neither rule. */
function viewCtx(me: MemberId, partner: MemberId | null, doneDocs: readonly Doc[]): ViewCtx {
  const at = gateNow();
  return { me, partner, now: at, today: localDayOf(at), doneAt: doneLookup(doneDocs) };
}

/** The viewer's context, refreshed at local midnight, on done markers and at the next opening by date or time. */
function useViewCtx(docs: readonly Doc[]): ViewCtx {
  const me = useMe().id;
  const partner = usePartner()?.id ?? null;
  const today = useToday();
  const { docs: doneDocs } = useCollection(DONE);
  const entries = useMemo(() => [...envelopeIndex(docs).values()], [docs]);
  const tick = useWakeAt(nextOpeningAt(entries, gateNow()));
  // `tick` stands for the clock: a new context is made when an opening time passes
  return useMemo(() => viewCtx(me, partner, doneDocs), [me, partner, today, doneDocs, tick, docs]);
}

export function useEnvelopes<T extends Json>(collection: string, q?: { box: EnvelopeBox }): Envelope<T>[] {
  assertCollection(collection);
  const { docs } = useCollection(collection);
  const ctx = useViewCtx(docs);
  const box = q?.box;
  return useMemo(() => boxEnvelopes<T>(envelopeIndex(docs).values() as Iterable<EnvelopeEntry<T>>, ctx, box), [docs, ctx, box]);
}

export function useEnvelope<T extends Json>(collection: string, id: string | null | undefined): Envelope<T> | undefined {
  assertCollection(collection);
  const { docs } = useCollection(collection);
  const ctx = useViewCtx(docs);
  return useMemo(() => {
    const entry = id ? (envelopeIndex(docs).get(id) as EnvelopeEntry<T> | undefined) : undefined;
    const view = entry && viewEnvelope<T>(entry, ctx);
    return view && !view.hidden ? view.envelope : undefined;
  }, [docs, ctx, id]);
}

export function useCanOpen(e: Envelope<unknown> | undefined): boolean {
  useToday();
  const { docs } = useCollection(DONE);
  const opensAt = e && ruleOpensAt(e.rule);
  const at = gateNow();
  useWakeAt(opensAt !== undefined && opensAt > at ? opensAt : undefined);
  return !!e && canOpen(e, at, localDayOf(at), doneLookup(docs));
}

export function useDoneAt(ref: UsRef | undefined): number | undefined {
  const { docs } = useCollection(DONE);
  return ref ? doneIndex(docs).get(doneKey(ref)) : undefined;
}

// -------------------------------------------------------------------------------------------------- actions

function currentCtx(): ViewCtx {
  return viewCtx(myId(), partnerId() ?? null, db.list(DONE));
}
async function entryOf(collection: string, id: string): Promise<EnvelopeEntry> {
  assertCollection(collection);
  assertEnvelopeId(id);
  await Promise.all([cacheReady(collection), cacheReady(DONE)]);
  return envelopeIndex(db.list(collection)).get(id) ?? { id };
}
const authorOf = (e: EnvelopeEntry): MemberId | undefined => (e.main ?? e.strict)?.from;
function assertAuthor(e: EnvelopeEntry): void {
  const from = authorOf(e);
  if (from === undefined) throw new SealError('nothing-sealed');
  if (from !== myId()) throw new SealError('not-yours');
}
/** Drops undefined values, which JSON would lose anyway and strict equality would not. */
function compact(doc: EnvelopeDoc): EnvelopeDoc {
  return Object.fromEntries(Object.entries(doc).filter(([, v]) => v !== undefined)) as unknown as EnvelopeDoc;
}
/** The document as the batch API wants it: plain JSON. */
const wire = (doc: EnvelopeDoc): Json => doc as unknown as Json;
const without = (doc: EnvelopeDoc, ...keys: (keyof EnvelopeDoc)[]): EnvelopeDoc =>
  Object.fromEntries(Object.entries(doc).filter(([k]) => !keys.includes(k as keyof EnvelopeDoc))) as unknown as EnvelopeDoc;

export async function sealEnvelope<T extends Json>(collection: string, e: {
  to?: MemberId; label: string; rule: RevealRule; body: T; strength?: SealStrength; announce?: boolean;
  hideUntilOpenable?: boolean; meta?: Record<string, Json>;
}): Promise<string> {
  assertCollection(collection);
  const from = myId();
  const to = e.to ?? partnerId() ?? 'partner';
  if (to === from) throw new SealError('not-yours');
  const strength = e.strength ?? (e.rule?.type === 'author' ? 'strict' : 'courtesy');
  const rule = normaliseRule(e.rule, strength);
  const label = cleanLabel(e.label);
  checkEnvelopeSizes(e.body, e.meta);
  const id = newId();
  const full = compact({
    v: 1, kind: 'envelope', sealed: true, from, to, label, rule, strength, body: e.body, meta: e.meta, createdAt: now(),
    hideUntilOpenable: strength === 'courtesy' && e.hideUntilOpenable ? true : undefined,
    announce: strength === 'strict' ? Boolean(e.announce) : undefined,
  });
  if (strength === 'courtesy') {
    await db.set(collection, id, full);
    return id;
  }
  await db.batch([
    { op: 'set', coll: collection, id: strictId(id), data: wire(full), opts: { private: true } },
    ...(e.announce ? [{ op: 'set' as const, coll: collection, id, data: wire(without(full, 'body')) }] : []),
  ]);
  return id;
}

/** Opens an envelope addressed to me. A second call changes nothing and returns the first answer. */
export async function openEnvelope(collection: string, id: string, o?: { tellSender?: boolean }): Promise<{ told: boolean }> {
  const entry = await entryOf(collection, id);
  const ctx = currentCtx();
  if (authorOf(entry) === ctx.me) throw new SealError('not-yours');
  const view = viewEnvelope(entry, ctx);
  if (!view) throw new SealError('nothing-sealed');
  if (view.envelope.state === 'opened') return { told: view.envelope.tellSender };
  if (!view.openable) throw new SealError('not-open-yet');
  const told = o?.tellSender ?? defaultTellSender(view.envelope.rule);
  if (told) await db.merge<EnvelopeDoc>(collection, id, { openedAt: now() });
  else {
    const stamp: OpenStampDoc = { v: 1, kind: 'open-stamp', envelopeId: id, openedAt: now() };
    await db.set(collection, stampId(id), stamp, { private: true });
  }
  return { told };
}

export async function tellSenderNow(collection: string, id: string): Promise<void> {
  const entry = await entryOf(collection, id);
  if (authorOf(entry) === myId()) throw new SealError('not-yours');
  if (!entry.main || typeof entry.main.deletedAt === 'number') throw new SealError('nothing-sealed');
  if (typeof entry.main.openedAt === 'number') return;
  if (typeof entry.stamp?.openedAt !== 'number') throw new SealError('not-open-yet');
  await db.merge<EnvelopeDoc>(collection, id, { openedAt: entry.stamp.openedAt });
}

export async function editEnvelope<T extends Json>(collection: string, id: string,
  patch: { label?: string; body?: T; rule?: RevealRule; meta?: Record<string, Json> }): Promise<void> {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const entry = await entryOf(collection, id);
    assertAuthor(entry);
    const current = entry.main?.body === undefined && entry.strict ? entry.strict : entry.main;
    if (!current || typeof entry.main?.deletedAt === 'number') throw new SealError('nothing-sealed');
    if (typeof entry.main?.openedAt === 'number') throw new SealError('already-open');
    checkEnvelopeSizes(patch.body, patch.meta);
    // Whole documents, not merges: a merge would leave fields of the old body behind.
    const next = compact({
      ...current,
      label: patch.label === undefined ? current.label : cleanLabel(patch.label),
      rule: patch.rule === undefined ? current.rule : normaliseRule(patch.rule, current.strength),
      body: patch.body === undefined ? current.body : patch.body,
      meta: patch.meta === undefined ? current.meta : patch.meta,
      editedAt: now(),
    });
    if (current === entry.strict) { // not handed over yet: only my phones hold it, so nothing can race
      await db.batch([
        { op: 'set', coll: collection, id: strictId(id), data: wire(next), opts: { private: true } },
        ...(entry.main ? [{ op: 'set' as const, coll: collection, id, data: wire(without(next, 'body')) }] : []),
      ]);
      return;
    }
    try {
      await db.set(collection, id, next, { ifRev: db.get(collection, id)?.rev ?? 0 });
      return;
    } catch (e) {
      if (isNamed(e, 'OfflineError')) throw new SealError('offline');
      if (!isNamed(e, 'ConflictError')) throw e; // the cache already holds the version that beat us: look again
    }
  }
  throw new SealError('busy');
}

/** The author hands a strict envelope over. Calling it again changes nothing. */
export async function releaseEnvelope(collection: string, id: string): Promise<void> {
  const entry = await entryOf(collection, id);
  assertAuthor(entry);
  if (typeof entry.main?.releasedAt === 'number') return;
  if (!entry.strict) throw new SealError('bad-rule'); // courtesy envelopes open by their own rule
  await db.batch([
    { op: 'set', coll: collection, id, data: wire({ ...entry.strict, releasedAt: now() }) },
    { op: 'del', coll: collection, id: strictId(id) },
  ]);
}

export async function unsendEnvelope(collection: string, id: string): Promise<'removed-unopened' | 'removed-after-open'> {
  const entry = await entryOf(collection, id);
  assertAuthor(entry);
  // A strict envelope nobody was told about leaves no trace at all.
  await db.batch([
    ...(entry.main ? [{ op: 'merge' as const, coll: collection, id, patch: { body: null, deletedAt: now() } }] : []),
    ...(entry.strict ? [{ op: 'del' as const, coll: collection, id: strictId(id) }] : []),
  ]);
  return typeof entry.main?.openedAt === 'number' ? 'removed-after-open' : 'removed-unopened';
}

/** Marks a linked thing as done, which opens every { type: 'after', ref } envelope. The first marker stands. */
export async function markDone(ref: UsRef): Promise<void> {
  const id = doneKey(ref);
  const by = myId();
  await cacheReady(DONE);
  if (db.get(DONE, id)) return;
  const marker: DoneDoc = { v: 1, ref, doneAt: now(), by };
  try {
    await db.set(DONE, id, marker, { ifRev: 0 });
  } catch (e) {
    if (isNamed(e, 'ConflictError')) return; // the other phone was first
    if (!isNamed(e, 'OfflineError')) throw e;
    if (!db.get(DONE, id)) await db.set(DONE, id, marker);
  }
}
