// Versioned documents. Entry i of a list turns a v = i + 1 document into v = i + 2 and returns a new object.
// Adding an optional field needs no hop: readers use `doc.field ?? default`. A hop is for a changed meaning or shape;
// it comes with a bump in DOC_V, a new frozen fixture folder and, when older builds would misread it, a raised
// minClientV written by the campaign's own hop.
import { DOC_V } from './constants';
import type { CollectionKey } from './constants';
import { NewerThanMe, RpgError } from './errors';

type Json = Record<string, unknown>;
export type Hop = (doc: Json) => Json;

export const MIGRATIONS: Record<CollectionKey, readonly Hop[]> = {
  campaign: [], heroes: [], orders: [], assists: [], items: [], mats: [], steps: [], expeditions: [], runs: [], seals: [],
  flags: [], quests: [], stations: [], plaques: [], timers: [], yarn: [], codex: [], receipts: [],
};

/** Walks a document hop by hop to `target`. The same object comes back when there is nothing to do. */
export function migrateWith<T>(hops: readonly Hop[], target: number, doc: unknown, what: string): T {
  const d = doc as Json | null | undefined;
  const v = d && typeof d === 'object' && !Array.isArray(d) ? d.v : undefined;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new RpgError('invalid', `${what} without a version`);
  if (v > target) throw new NewerThanMe(what);
  let out = d as Json;
  for (let at = v; at < target; at++) {
    const hop = hops[at - 1];
    if (!hop) throw new RpgError('invalid', `${what} has no step from version ${at}`);
    out = { ...hop(out), v: at + 1 };
  }
  return out as T;
}

/** Pure. Throws NewerThanMe, or RpgError('invalid') for something that is not a versioned document. */
export function migrate<T>(collection: CollectionKey, doc: unknown): T {
  return migrateWith<T>(MIGRATIONS[collection], DOC_V[collection], doc, collection);
}
