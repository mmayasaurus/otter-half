// Tonight, the shared "about us" facts and the pack switches: small shared documents either partner writes.
import type { BatchOp } from '@/core/sdk';
import { effectiveTonight, isTonightSet, tonightPatch, type TonightDoc } from '../logic/tonight';
import type { Mood, RaftFacts, Tonight } from '../types';
import type { Db } from './db';
import { FACTS_ID, RAFT, TONIGHT_ID, packsId } from './keys';

export interface FactsDoc { home?: boolean; history?: boolean }
export interface PackToggleDoc { on?: Record<string, boolean> }

export const NO_FACTS: RaftFacts = Object.freeze({ home: false, history: false });

export function readTonight(db: Db, nowMs: number): Tonight | null {
  return effectiveTonight(db.get<TonightDoc>(RAFT, TONIGHT_ID)?.data, nowMs);
}

export function setTonight(db: Db, patch: { setting?: 'together' | 'apart'; mood?: Mood }, nowMs: number): Promise<void> {
  const prev = db.get<TonightDoc>(RAFT, TONIGHT_ID)?.data;
  return db.batch([merge(TONIGHT_ID, tonightPatch(prev, patch, nowMs, isTonightSet(prev, nowMs)))]);
}

export function clearTonight(db: Db): Promise<void> {
  return db.batch([merge(TONIGHT_ID, { setAt: 0 })]);
}

export function factsOf(doc: FactsDoc | undefined): RaftFacts {
  return { home: doc?.home === true, history: doc?.history === true };
}

export function readFacts(db: Db): RaftFacts { return factsOf(db.get<FactsDoc>(RAFT, FACTS_ID)?.data); }

export function setFacts(db: Db, patch: Partial<RaftFacts>): Promise<void> {
  const out: Record<string, boolean> = {};
  if (patch.home !== undefined) out.home = patch.home;
  if (patch.history !== undefined) out.history = patch.history;
  return Object.keys(out).length ? db.batch([merge(FACTS_ID, out)]) : Promise.resolve();
}

export function readToggles(db: Db, deckId: string): Record<string, boolean> | undefined {
  return db.get<PackToggleDoc>(RAFT, packsId(deckId))?.data?.on;
}

export function setPackToggle(db: Db, deckId: string, packId: string, on: boolean): Promise<void> {
  return db.batch([merge(packsId(deckId), { on: { [packId]: on } })]);
}

function merge(id: string, patch: { [key: string]: string | number | boolean | null | Record<string, boolean> }): BatchOp {
  return { op: 'merge', coll: RAFT, id, patch };
}
