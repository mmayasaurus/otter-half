// The shelf: finished glyphs become entries and totals exactly once for the pair, and each partner is paid once
// (spec 4.8). Nothing else in the module changes the totals.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import { day } from '@/core/services';
import { finishPlay, giveStamp, heartKeepsake, removeStamp, saveKeepsake } from '@/kits/party-play-kit';
import type { FinishResult, Stamp } from '@/kits/party-play-kit';
import { COLL, ID, RAFT, TITLE, isMilestone, shelfColl } from '../config';
import { monthBefore, newestFirst, paidToday, starsFor, tierFor, titleOf, utcMonth } from '../logic/shelf';
import { ZERO, applyResult } from '../logic/tallies';
import type { GlyphRound, MemberId, ShelfEntry, ShelfRow, Tallies } from '../logic/types';
import { secretOf } from '../logic/veil';
import { countable, loadRounds } from './rounds';

// ---- reading ----------------------------------------------------------------------------------------------------

const toRow = (doc: Doc<ShelfEntry>, month: string): ShelfRow => ({ ...doc.data, id: doc.id, month, pending: doc.pending });
export const rowsNow = (month: string): ShelfRow[] =>
  db.list<ShelfEntry>(shelfColl(month)).filter((d) => !d.locked && d.data?.v === 1).map((d) => toRow(d, month));
export function entryNow(month: string, id: string): ShelfRow | undefined {
  const doc = db.get<ShelfEntry>(shelfColl(month), id);
  return doc && !doc.locked ? toRow(doc, month) : undefined;
}

export interface Months { loading: boolean; rows: ShelfRow[] }
/** A live view over any number of months, newest first (the hooks of the SDK take one collection each). */
export function useMonths(months: readonly string[]): Months {
  const key = [...new Set(months)].join(' ');
  const view = useMemo(() => {
    const list = key.split(' ').filter(Boolean);
    let last: { docs: unknown[]; loading: boolean; value: Months } | null = null;
    return {
      list,
      subscribe(cb: () => void): () => void {
        const offs = list.map((m) => db.subscribe(shelfColl(m), cb));
        return () => offs.forEach((off) => off());
      },
      read(): Months {
        const docs = list.map((m) => db.list(shelfColl(m)));
        const loading = list.some((m) => db.isLoading(shelfColl(m)));
        if (last && last.loading === loading && docs.every((d, i) => d === last!.docs[i])) return last.value;
        last = { docs, loading, value: { loading, rows: list.flatMap(rowsNow).sort(newestFirst) } };
        return last.value;
      },
    };
  }, [key]);
  useEffect(() => {
    // offline and never loaded before: the view stays with what the phone knows
    for (const m of view.list) void db.load(shelfColl(m)).catch(() => undefined);
  }, [view]);
  return useSyncExternalStore(view.subscribe, view.read, view.read);
}

/** A finished glyph as the shelf keeps it, without its place in the run; null when its secret cannot be read. */
export function entryOf(r: GlyphRound): Omit<ShelfEntry, 'runAfter' | 'newBest'> | null {
  const secret = secretOf(r.config);
  const { config: c, state: s } = r;
  if (!secret || !s.outcome || s.outcome === 'dropped' || r.finishedAt === null) return null;
  return {
    v: 1, phrase: secret.a, glyph: c.glyph, spares: s.spares, value: c.value, cat: c.cat, src: c.src,
    maker: r.makerId, guesser: r.guesserId, outcome: s.outcome, guesses: s.guesses.map((g) => g.t), points: s.points, at: r.finishedAt,
    ...(secret.card ? { card: secret.card } : {}), ...(secret.by ? { by: secret.by } : {}), ...(c.set !== undefined ? { set: c.set } : {}),
  };
}

// ---- settling ---------------------------------------------------------------------------------------------------

async function settleOne(r: GlyphRound): Promise<void> {
  const entry = entryOf(r);
  if (!entry) return;
  const month = utcMonth(entry.at);
  const coll = shelfColl(month);
  await Promise.all([db.load(coll), db.load(COLL.tallies)]);
  for (let attempt = 0; attempt < 5; attempt++) {
    // removed from the shelf meanwhile: the match went with the entry, and it has been counted
    if (db.get(coll, r.id) || !db.get(COLL.matches, r.id)) return;
    const doc = db.get<Tallies>(COLL.tallies, RAFT);
    const { next, runAfter, newBest } = applyResult(doc?.data ?? ZERO, { ...entry, month });
    const ops: BatchOp[] = [
      { op: 'set', coll, id: r.id, data: { ...entry, runAfter, newBest } as unknown as Json, opts: { ifRev: 0 } },
      { op: 'set', coll: COLL.tallies, id: RAFT, data: next as unknown as Json, opts: { ifRev: doc?.rev ?? 0 } },
    ];
    try {
      await db.batch(ops);
      return;
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      // the other phone was faster: its version arrives with the refusal or a moment later
      await new Promise((done) => setTimeout(done, 60 * (attempt + 1)));
    }
  }
}

let settling: Promise<void> | null = null;
let again = false;
/**
 * Puts every finished glyph without an entry on the shelf, oldest first. Call it only while the collections are fresh
 * (online and not syncing): a phone that is still catching up could mistake a removed glyph for a new one.
 */
export function settlePending(me: MemberId): Promise<void> {
  if (settling) {
    again = true;
    return settling;
  }
  settling = (async () => {
    try {
      do {
        again = false;
        for (const r of countable(await loadRounds(me))) await settleOne(r);
      } while (again);
    } catch (e) {
      if (!(e instanceof OfflineError)) console.warn('[party-emoji] a finished glyph could not be settled yet', e);
    } finally {
      settling = null;
    }
  })();
  return settling;
}

// ---- my part of a result ----------------------------------------------------------------------------------------

/** Results opened on this phone since it started: the lobby need not wait for the document to say so. */
export const seenHere = new Set<string>();
const finishing = new Map<string, Promise<FinishResult | undefined>>();
/** One after the other, so that the daily limit sees every earlier one. */
let line: Promise<unknown> = Promise.resolve();

/** Pays and counts a settled glyph for me, the first time I see it. `quiet` puts an old one away without a word. */
export function finishForMe(row: ShelfRow, me: MemberId, quiet = false): Promise<FinishResult | undefined> {
  seenHere.add(row.id);
  const going = finishing.get(row.id);
  if (going) return going;
  const job = line.then(() => finishNow(row, me, quiet)).catch((e: unknown) => {
    if (!(e instanceof OfflineError)) console.warn('[party-emoji] a reward will be tried again next time', e);
    return undefined;
  }).finally(() => finishing.delete(row.id));
  finishing.set(row.id, job);
  line = job;
  return job;
}

async function finishNow(row: ShelfRow, me: MemberId, quiet: boolean): Promise<FinishResult | undefined> {
  const fresh = entryNow(row.month, row.id);
  if (!fresh || fresh.seen?.[me]) return undefined;
  const month = utcMonth(now());
  const months = [month, monthBefore(month)];
  await Promise.all(months.map((m) => db.load(shelfColl(m))));
  const today = day.today();
  const tier = quiet ? 'none' : tierFor(row, paidToday(months.flatMap(rowsNow), me, today));
  const solved = row.outcome === 'solved';
  const result = await finishPlay({ id: row.id, moduleId: ID }, {
    tier,
    mode: 'classic',
    outcome: { kind: 'coop', stars: starsFor(row), best: row.newBest },
    participants: [row.maker, row.guesser],
    stats: { rounds: 1, solved: solved ? 1 : 0 },
    bests: { run: row.runAfter },
    feed: !quiet && row.newBest && isMilestone(row.runAfter) ? { text: `reached a run of ${row.runAfter} in ${TITLE}`, link: link(ID) } : null,
    summaryLine: solved ? `Solved a glyph in ${TITLE}` : `Traded emoji in ${TITLE}`,
  });
  await db.merge(shelfColl(row.month), row.id, { seen: { [me]: now() }, ...(tier === 'quick' ? { paid: { [me]: today } } : {}) });
  return result;
}

// ---- hearts, stamps, taking down --------------------------------------------------------------------------------

const merge = (row: ShelfRow, patch: object): Promise<unknown> => db.merge(shelfColl(row.month), row.id, patch);

export async function heartGlyph(row: ShelfRow, me: MemberId, on: boolean): Promise<void> {
  await merge(row, { hearts: { [me]: on ? true : null } });
  const keepsake = `kg.${row.id}`;
  if (on) {
    await saveKeepsake({
      moduleId: ID, kind: 'glyph', title: titleOf(row), by: [row.maker],
      // the emoji go in the text: the glyph field takes 16 characters and six emoji can be longer
      preview: { text: row.glyph.join('') }, link: link(ID, `/g/${row.month}/${row.id}`),
    }, { id: keepsake });
  }
  try {
    await heartKeepsake(keepsake, on);
  } catch (e) {
    // somebody took the keepsake off the Sandbar; the heart on the glyph itself still counts
    if ((e as { code?: string }).code !== 'missing') throw e;
  }
}

/** One stamp per glyph, from the guesser to the maker; null takes it back. */
export async function stampGlyph(row: ShelfRow, stamp: Stamp | null): Promise<void> {
  await merge(row, { stamp });
  if (stamp) await giveStamp(row.maker, stamp, { moduleId: ID, label: row.phrase, roundKey: row.id });
  else await removeStamp(row.id);
}

/** The match goes in the same write as the entry: a finished glyph without an entry would be counted again. */
export async function removeGlyph(row: ShelfRow): Promise<void> {
  const ops: BatchOp[] = [{ op: 'del', coll: shelfColl(row.month), id: row.id }];
  await db.load(COLL.matches);
  if (db.get(COLL.matches, row.id)) ops.push({ op: 'del', coll: COLL.matches, id: row.id });
  await db.batch(ops);
}
