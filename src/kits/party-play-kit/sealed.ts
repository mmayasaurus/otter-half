// Seal, reveal, unseal (spec 4.3 to 4.6). The server opens a sealed pair the moment both halves exist; this file
// writes the halves and derives what each partner may see.
import { useMemo } from 'react';
import { COLL, SEAL_MODE } from './config';
import { draftId, entryId, packId, packSeal, stepSeal } from './ids';
import { sendNotice } from './notices';
import { onePhone, onePhoneView, useOnePhone } from './one-phone';
import { getPorts } from './ports';
import type { BatchOp, Doc, Json, WriteOpts } from './ports';
import { asPartyError, background, runtime } from './runtime';
import type { Runtime } from './runtime';
import { buildEntry, draftEntries, draftSteps, stepView } from './sealed-logic';
import type { AnySealed, StepDocs } from './sealed-logic';
import { haveSession, sessionNow, sessionOf, storedSteps } from './session-docs';
import { allSteps, sortedUnique, stepsOf, stepsPatch } from './session-logic';
import { markWatchedOn } from './sessions';
import { PartyError } from './types';
import type { DraftDoc, MemberId, PackDoc, PartySession, Sealed, SealedAll, SealedStep, StoredSession } from './types';

const sealedWith = (key: string): WriteOpts | undefined => (SEAL_MODE === 'native' ? { sealed: key } : undefined);
const json = (x: unknown): Json => x as Json;

function stepDocs(rt: Runtime, s: PartySession, step: number): StepDocs {
  const { docs } = rt.ports;
  const { me, partner } = rt;
  if (s.reveal === 'per-session') {
    return {
      ownPack: docs.get<PackDoc>(COLL.entries, packId(s.id, me)),
      ownDraft: docs.get<DraftDoc>(COLL.entries, draftId(s.id, me)),
      theirPack: partner ? docs.get<PackDoc>(COLL.entries, packId(s.id, partner)) : undefined,
    };
  }
  return {
    own: docs.get<AnySealed>(COLL.entries, entryId(s.id, step, me)),
    their: partner ? docs.get<AnySealed>(COLL.entries, entryId(s.id, step, partner)) : undefined,
  };
}

function assertStep(s: PartySession, step: number): void {
  if (!Number.isInteger(step) || step < 0 || step >= s.steps.length) throw new PartyError('invalid', 'step');
}

export async function sealOn(rt: Runtime, sid: string, step: number, answer: unknown,
  extra: { prediction?: unknown; note?: string } = {}, as?: MemberId): Promise<void> {
  const { ports, me } = rt;
  if (onePhone.get(sid)) return onePhone.seal(sid, step, as ?? me, answer, ports.now(), extra);
  await haveSession(rt, sid);
  // From here to the write nothing awaits, so two taps in the same frame cannot both get through.
  const s = sessionNow(rt, sid);
  if (s.status === 'finished' || s.status === 'archived') throw new PartyError('not-ready');
  assertStep(s, step);
  const before = stepsOf(s.sealed, me);
  const listStep: BatchOp = { op: 'merge', coll: COLL.sessions, id: sid, patch: { sealed: stepsPatch(storedSteps(rt, sid)?.sealed, me, [step], true) } };
  if (stepView(s, step, stepDocs(rt, s, step), rt.partner).mine) {
    // An entry the session does not list would block the round for both, so list it.
    if (s.reveal === 'per-step' && !before.includes(step)) await ports.docs.batch([listStep]);
    return;
  }
  const entry = buildEntry(step, me, answer, ports.now(), extra);
  if (s.reveal === 'per-session') return sealIntoDraft(rt, s, entry);
  const done = ports.docs.batch([
    { op: 'set', coll: COLL.entries, id: entryId(sid, step, me), data: json(entry), opts: sealedWith(stepSeal(sid, step)) },
    listStep,
  ]);
  announce(rt, s, before, sortedUnique([...before, step]));
  await done;
}

async function sealIntoDraft(rt: Runtime, s: PartySession, entry: AnySealed): Promise<void> {
  const { docs } = rt.ports;
  const id = draftId(s.id, rt.me);
  const before = docs.get<DraftDoc>(COLL.entries, id);
  const boxed: Json = [json(entry)]; // boxed: see DraftDoc
  if (new Set([...draftSteps(before), entry.step]).size < s.steps.length) {
    await docs.merge(COLL.entries, id, { e: { [String(entry.step)]: boxed } }, { private: true });
    return;
  }
  // The last answer: everything goes into the sealed pack at once, and only now does the partner learn anything.
  const entries = [...draftEntries(before).filter((e) => e.step !== entry.step), entry].sort((a, b) => a.step - b.step);
  const all = allSteps(s.steps.length);
  const ops: BatchOp[] = [
    { op: 'set', coll: COLL.entries, id: packId(s.id, rt.me), data: json({ entries }), opts: sealedWith(packSeal(s.id)) },
    { op: 'merge', coll: COLL.sessions, id: s.id, patch: { sealed: { [rt.me]: all } } },
  ];
  if (before) ops.push({ op: 'del', coll: COLL.entries, id });
  const done = docs.batch(ops);
  announce(rt, s, [], all);
  await done;
}

/** The automatic notices of 4.12: "something for you" for my first unmatched step, "pop" when I completed the session. */
export function noticeAfterSeal(s: PartySession, before: readonly number[], after: readonly number[], partner: MemberId | null):
  'waiting' | 'reveal' | null {
  if (!partner) return null;
  const theirs = stepsOf(s.sealed, partner);
  const ahead = (mine: readonly number[]): boolean => mine.some((i) => !theirs.includes(i));
  if (!ahead(before) && ahead(after)) return 'waiting';
  const n = s.steps.length;
  return before.length < n && after.length === n && theirs.length === n ? 'reveal' : null;
}

function announce(rt: Runtime, s: PartySession, before: readonly number[], after: readonly number[]): void {
  const stored = rt.ports.docs.get<StoredSession>(COLL.sessions, s.id)?.data;
  if (s.pace !== 'async' || stored?.autoNotify === false) return;
  const kind = noticeAfterSeal(s, before, after, rt.partner);
  if (kind) background('a notice', sendNotice(rt, s, kind));
}

export async function unsealOn(rt: Runtime, sid: string, step: number, as?: MemberId): Promise<void> {
  const { ports, me } = rt;
  const { docs } = ports;
  if (onePhone.get(sid)) return onePhone.unseal(sid, step, as ?? me, ports.now());
  await haveSession(rt, sid);
  const s = sessionNow(rt, sid);
  assertStep(s, step);
  const d = stepDocs(rt, s, step);
  const view = stepView(s, step, d, rt.partner);
  if (!view.mine) return;
  if (s.status === 'finished' || s.status === 'archived') throw new PartyError('not-ready');
  if (d.ownDraft && !d.ownPack) {
    await docs.merge(COLL.entries, d.ownDraft.id, { e: { [String(step)]: null } });
    return;
  }
  if (view.partnerSealed) throw new PartyError('too-late');
  if (!rt.online() || view.delivery === 'queued') throw new PartyError('offline');

  const perSession = s.reveal === 'per-session';
  const own = (perSession ? d.ownPack : d.own) as unknown as Doc<Json>;
  const key = perSession ? packSeal(sid) : stepSeal(sid, step);
  // A pack stands for every step at once; a single answer only ever speaks for its own.
  const say = (sealed: boolean): BatchOp => ({
    op: 'merge', coll: COLL.sessions, id: sid,
    patch: { sealed: perSession ? { [me]: sealed ? allSteps(s.steps.length) : [] } : stepsPatch(storedSteps(rt, sid)?.sealed, me, [step], sealed) },
  });
  // All of it or none of it. "No answer from the server" may still mean "done", and a session that lists a step whose
  // entry is gone could never be finished by anybody.
  const ops: BatchOp[] = [{ op: 'del', coll: COLL.entries, id: own.id, opts: { ifRev: own.rev } }];
  if (perSession) {
    const e: DraftDoc['e'] = {};
    for (const entry of (d.ownPack as Doc<PackDoc>).data.entries) if (entry.step !== step) e[String(entry.step)] = [entry];
    ops.push({ op: 'set', coll: COLL.entries, id: draftId(sid, me), data: json({ e }), opts: { private: true } }, say(false));
  } else {
    ops.push(say(false));
  }
  try {
    await docs.batch(ops);
  } catch (err) {
    throw asPartyError(err);
  }
  // A reveal does not change the revision, so the server may have opened the pair just before it took my delete.
  // The partner's open entry is the proof: put mine back exactly as it was and let the reveal stand.
  const after = stepDocs(rt, s, step);
  const theirs = perSession ? after.theirPack : after.their;
  if (!theirs || theirs.locked) return;
  const back: BatchOp[] = [{ op: 'set', coll: COLL.entries, id: own.id, data: own.data, opts: sealedWith(key) }, say(true)];
  if (perSession) back.push({ op: 'del', coll: COLL.entries, id: draftId(sid, me) });
  await docs.batch(back);
  throw new PartyError('too-late');
}

// ---- Hooks ------------------------------------------------------------------------------------------------

const byId = new WeakMap<object, Map<string, Doc<unknown>>>();
/** One index per version of the collection, however many components read it. */
function indexOf(docs: Doc<unknown>[]): Map<string, Doc<unknown>> {
  let index = byId.get(docs);
  if (!index) byId.set(docs, (index = new Map(docs.map((d) => [d.id, d]))));
  return index;
}

export function useSealedStep<A, P = never>(sessionId: string, step: number, opts?: { as?: MemberId }): SealedStep<A, P> {
  const ports = getPorts();
  const { me, partner } = ports.hooks.useIdentity();
  const online = ports.hooks.useOnline();
  const settled = ports.hooks.useSettled(COLL.sessions);
  const { doc } = ports.hooks.useDoc<StoredSession>(COLL.sessions, sessionId);
  const shared = useOnePhone(sessionId);
  const session = shared?.session ?? sessionOf(doc, ports.now());
  const as = opts?.as ?? me ?? '';

  // Only the documents this step needs, so a screen does not re-render for every other round's bubbles.
  const pack = session?.reveal === 'per-session';
  const stored = Boolean(session && !shared && me);
  const id = (make: (who: MemberId) => string, who: MemberId | null): string | null => (stored && who ? make(who) : null);
  const own = ports.hooks.useDoc<AnySealed & PackDoc>(COLL.entries, id((m) => (pack ? packId(sessionId, m) : entryId(sessionId, step, m)), me)).doc;
  const their = ports.hooks.useDoc<AnySealed & PackDoc>(COLL.entries, id((m) => (pack ? packId(sessionId, m) : entryId(sessionId, step, m)), partner)).doc;
  const draft = ports.hooks.useDoc<DraftDoc>(COLL.entries, pack ? id((m) => draftId(sessionId, m), me) : null).doc;

  return useMemo(() => {
    const actions = {
      seal: async (answer: A | null, extra?: { prediction?: P; note?: string }) => { await sealOn(runtime(), sessionId, step, answer, extra, as); },
      unseal: async () => { await unsealOn(runtime(), sessionId, step, as); },
      markWatched: async () => { await markWatchedOn(runtime(), sessionId, [step]); },
    };
    const base = { partnerSealed: false, revealed: false, watched: false, delivery: 'none' as const, canUnseal: false };
    if (!session) return { status: settled ? 'missing' : 'loading', ...base, ...actions };
    const out: SealedStep<A, P> = { status: 'ready', ...base, ...actions };
    let mine: AnySealed | undefined;
    let theirs: AnySealed | undefined;
    if (shared) {
      const v = onePhoneView(shared, step, as);
      mine = v.mine;
      theirs = v.partner;
      out.partnerSealed = v.partnerSealed;
      out.revealed = v.revealed;
      out.delivery = v.mine ? 'sent' : 'none';
      out.canUnseal = Boolean(v.mine) && !v.partnerSealed;
    } else {
      const v = stepView(session, step, pack ? { ownPack: own, theirPack: their, ownDraft: draft } : { own, their }, partner);
      mine = v.mine;
      theirs = v.partner;
      out.partnerSealed = v.partnerSealed;
      out.revealed = v.revealed;
      out.delivery = v.delivery;
      const open = session.status !== 'finished' && session.status !== 'archived';
      out.canUnseal = open && v.recallable && (online || Boolean(pack && !own));
    }
    out.watched = stepsOf(session.watched, shared ? as : me).includes(step);
    if (mine) out.mine = mine as Sealed<A, P>;
    if (theirs) out.partner = theirs as Sealed<A, P>;
    return out;
  }, [session, shared, settled, own, their, draft, pack, step, sessionId, as, me, partner, online]);
}

const NOTHING: SealedAll<never, never> = { mine: [], partner: [], revealedSteps: [], allRevealed: false };

export function useSealedAll<A, P = never>(sessionId: string, opts?: { as?: MemberId }): SealedAll<A, P> {
  const ports = getPorts();
  const { me, partner } = ports.hooks.useIdentity();
  const { doc } = ports.hooks.useDoc<StoredSession>(COLL.sessions, sessionId);
  const { docs } = ports.hooks.useCollection<unknown>(COLL.entries);
  const shared = useOnePhone(sessionId);
  const session = shared?.session ?? sessionOf(doc, ports.now());
  const as = opts?.as ?? me ?? '';
  return useMemo(() => {
    if (!session) return NOTHING as SealedAll<A, P>;
    const index = indexOf(docs);
    const find = <T,>(id: string): Doc<T> | undefined => index.get(id) as Doc<T> | undefined;
    const mine: AnySealed[] = [];
    const theirs: AnySealed[] = [];
    const revealedSteps: number[] = [];
    const packs: StepDocs = shared || session.reveal === 'per-step' || !me ? {} : {
      ownPack: find(packId(session.id, me)),
      ownDraft: find(draftId(session.id, me)),
      theirPack: partner ? find(packId(session.id, partner)) : undefined,
    };
    for (const step of allSteps(session.steps.length)) {
      const v = shared ? onePhoneView(shared, step, as) : stepView(session, step, session.reveal === 'per-session' ? packs : {
        own: me ? find(entryId(session.id, step, me)) : undefined,
        their: partner ? find(entryId(session.id, step, partner)) : undefined,
      }, partner);
      if (v.mine) mine.push(v.mine);
      if (v.partner) theirs.push(v.partner);
      if (v.revealed) revealedSteps.push(step);
    }
    return {
      mine: mine as Sealed<A, P>[],
      partner: theirs as Sealed<A, P>[],
      revealedSteps,
      allRevealed: revealedSteps.length === session.steps.length,
    };
  }, [session, shared, docs, me, partner, as]);
}
