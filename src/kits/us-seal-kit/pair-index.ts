// One index per collection, rebuilt only when the collection changes, so 400 history rows share one pass (spec 11.2).
import { db, type Doc } from '@/core/sdk';
import { parsePairDocId } from './ids';
import type { DocLike, PairSnapshot } from './pair-logic';
import type { MemberId, PairGateDoc, PairPartDoc, PairSlipDoc } from './types';

interface PairRows {
  parts: Map<MemberId, Doc<PairPartDoc>>;
  slips: Map<MemberId, Doc<PairSlipDoc>>;
  gate?: Doc<PairGateDoc>;
}
export type PairIndex = Map<string, PairRows>;

const cache = new WeakMap<readonly Doc[], PairIndex>();

export function pairIndex(docs: readonly Doc[]): PairIndex {
  const known = cache.get(docs);
  if (known) return known;
  const index: PairIndex = new Map();
  for (const doc of docs) {
    const role = parsePairDocId(doc.id);
    if (!role || doc.locked) continue;
    let rows = index.get(role.pairId);
    if (!rows) index.set(role.pairId, (rows = { parts: new Map(), slips: new Map() }));
    if (role.role === 'gate') rows.gate = doc as Doc<PairGateDoc>;
    else if (role.role === 'part') rows.parts.set(role.member, doc as Doc<PairPartDoc>);
    else rows.slips.set(role.member, doc as Doc<PairSlipDoc>);
  }
  cache.set(docs, index);
  return index;
}

const like = <D>(d: Doc<D>): DocLike<D> => ({ data: d.data, rev: d.rev, pending: d.pending });

export function snapshotFrom<T>(docs: readonly Doc[], pairId: string, me: MemberId): PairSnapshot<T> {
  const rows = pairIndex(docs).get(pairId);
  const snap: PairSnapshot<T> = {};
  if (!rows) return snap;
  for (const [member, part] of rows.parts) {
    // The body type is the caller's promise about its own collection.
    const doc = like(part) as DocLike<PairPartDoc<T>>;
    if (member === me) snap.mine = doc;
    else snap.theirs = doc;
  }
  const slip = rows.slips.get(me);
  if (slip) snap.slip = like(slip) as DocLike<PairSlipDoc<T>>;
  if (rows.gate) snap.gate = like(rows.gate);
  return snap;
}

export const snapshotNow = <T>(collection: string, pairId: string, me: MemberId): PairSnapshot<T> =>
  snapshotFrom<T>(db.list(collection), pairId, me);
