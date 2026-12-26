// The seen set and the dealing cadence of a deck. `deckKey` is the deck id, or '<deckId>.ours' for the Ours pile.
import type { BatchOp } from '@/core/sdk';
import { bucketOf } from '../hash';
import type { Cadence, SlotKind } from '../logic/pick';
import { currentCycle, mergeSeen } from '../logic/seen';
import { memoOnList, type Db } from './db';
import { CYCLES, SEEN, seenId, seenPrefix } from './keys';

export interface SeenDoc { deck: string; cycle: number; ids: Record<string, number> }

export interface CycleDoc {
  n?: number;
  done?: Record<string, number>;
  last?: string[];
  sinceWild?: number; wilds?: number;
  sinceBottle?: number; bottles?: number;
  /** What the last dealt slot held. */
  tail?: SlotKind;
  /** This deck finishes without a ceremony, so it is left out of the couple's totals. */
  quiet?: boolean;
  saw?: Record<string, number>;
}

const tideEntries = memoOnList<SeenDoc, string, ReadonlyMap<string, number>>((docs, prefix) =>
  mergeSeen(docs.filter((d) => d.id.startsWith(prefix) && d.data).map((d) => d.data)));

export function readSeen(db: Db, deckKey: string, cycle: number): ReadonlyMap<string, number> {
  return tideEntries(db.list<SeenDoc>(SEEN), seenPrefix(deckKey, cycle));
}

export function readCycle(db: Db, deckKey: string): CycleDoc { return db.get<CycleDoc>(CYCLES, deckKey)?.data ?? {}; }

export function cadenceOf(doc: CycleDoc): Cadence {
  return { sinceWild: doc.sinceWild ?? 0, wilds: doc.wilds ?? 0, sinceBottle: doc.sinceBottle ?? 0,
    bottles: doc.bottles ?? 0, tail: doc.tail ?? null };
}

/** One merge per touched bucket. `null` takes an entry out again. */
export function seenOps(deckKey: string, cycle: number, buckets: number, entries: ReadonlyMap<string, number | null>): BatchOp[] {
  const byBucket = new Map<number, Record<string, number | null>>();
  for (const [id, v] of entries) {
    const b = bucketOf(id, buckets);
    const ids = byBucket.get(b) ?? {};
    ids[id] = v;
    byBucket.set(b, ids);
  }
  return [...byBucket].map(([b, ids]) => ({ op: 'merge', coll: SEEN, id: seenId(deckKey, cycle, b),
    patch: { deck: deckKey, cycle, ids } }));
}

/** Deletes the seen documents of tides before `cycle`. */
export function sweepOps(db: Db, deckKey: string, cycle: number): BatchOp[] {
  return db.list<SeenDoc>(SEEN)
    .filter((d) => d.data?.deck === deckKey && d.data.cycle < cycle)
    .map((d) => ({ op: 'del', coll: SEEN, id: d.id }));
}

/** Finished tides over every deck that celebrates them. */
export function countFinished(db: Db): number {
  let n = 0;
  for (const { data } of db.list<CycleDoc>(CYCLES)) if (data && !data.quiet) n += currentCycle(data.done) - 1;
  return n;
}
