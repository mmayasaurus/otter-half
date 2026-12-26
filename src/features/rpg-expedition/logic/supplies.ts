// Pockets, supplies aboard, and the help they give. Pure sums; data.ts does the writing.
import type { Id, MemberId, NodeKind } from '@/kits/rpg-engine';
import type { ExpeditionDoc } from '@/kits/rpg-save';
import type { TripDoc } from './types';

export type Counts = Record<Id, number>;
export const SLOTS = 3;
export const ABOARD_MAX = 9;
export const BUFFS_MAX = 8;

const tidy = (c: Counts): Counts => Object.fromEntries(Object.entries(c).filter(([, n]) => n > 0));
export const total = (c: Counts): number => Object.values(c).reduce((a, b) => a + b, 0);

/** My slots as counts, never more than I own. */
export function packCounts(slots: readonly (Id | null)[], stock: Counts): Counts {
  const out: Counts = {};
  for (const id of slots.slice(0, SLOTS)) if (id && (out[id] ?? 0) < (stock[id] ?? 0)) out[id] = (out[id] ?? 0) + 1;
  return out;
}
/** The same slots, with those nothing is left for turned empty. */
export function fillable(slots: readonly (Id | null)[], stock: Counts): (Id | null)[] {
  const used: Counts = {};
  return slots.map((id) => {
    if (!id || (used[id] ?? 0) >= (stock[id] ?? 0)) return null;
    used[id] = (used[id] ?? 0) + 1;
    return id;
  });
}
export function addSupplies(aboard: Counts, more: Counts): Counts {
  const out = { ...aboard };
  for (const [id, n] of Object.entries(more)) out[id] = Math.min(ABOARD_MAX, (out[id] ?? 0) + n);
  return tidy(out);
}

export type UseRefusal = 'none-left' | 'run-open' | 'already-on' | 'full-hands';
type Aboard = Pick<ExpeditionDoc, 'supplies' | 'buffs' | 'openRunId'>;
export function refusalOf(e: Aboard, id: Id, buffId: Id): UseRefusal | null {
  if (e.openRunId) return 'run-open';
  if (!((e.supplies[id] ?? 0) > 0)) return 'none-left';
  if (e.buffs.includes(buffId)) return 'already-on';
  return e.buffs.length >= BUFFS_MAX ? 'full-hands' : null;
}
/** Both halves of using one, or null when it cannot be used. */
export const takeOne = (e: Aboard, id: Id, buffId: Id): Pick<ExpeditionDoc, 'supplies' | 'buffs'> | null =>
  (refusalOf(e, id, buffId) ? null : { supplies: tidy({ ...e.supplies, [id]: e.supplies[id]! - 1 }), buffs: [...e.buffs, buffId] });
export const putBack = (e: Aboard, id: Id, buffId: Id): Pick<ExpeditionDoc, 'supplies' | 'buffs'> | null =>
  (e.openRunId || !e.buffs.includes(buffId) ? null
    : { supplies: addSupplies(e.supplies, { [id]: 1 }), buffs: e.buffs.filter((b) => b !== buffId) });

const FIGHTS: ReadonlySet<NodeKind> = new Set<NodeKind>(['untangle', 'knotty', 'snarl']);
const TALKS: ReadonlySet<NodeKind> = new Set<NodeKind>(['scene', 'tieup']);
export interface BuffLike { charges?: number; scope?: string }
/** The buffs whose one charge went into a run that advanced. An unknown buff is never spent. */
export function spentBuffs(
  buffs: readonly Id[], run: { kind: NodeKind; result: string; rolled: boolean }, defOf: (id: Id) => BuffLike | undefined,
): Id[] {
  if (run.result === 'regroup' || run.result === 'withdrew') return [];
  const scope = FIGHTS.has(run.kind) ? 'untangling' : TALKS.has(run.kind) && run.rolled ? 'check' : null;
  return scope ? buffs.filter((id) => { const d = defOf(id); return d?.charges === 1 && d.scope === scope; }) : [];
}

/**
 * Who takes which leftovers home: seat a up to what seat a packed, then seat b likewise, and what was found on the way
 * in turns, a first. Nothing is lost and nothing is made up. With one Tender everything is that hero's.
 */
export function unpack(packed: TripDoc['packed'], left: Counts, seats: readonly MemberId[]): Record<MemberId, Counts> {
  const out: Record<MemberId, Counts> = Object.fromEntries(seats.map((m) => [m, {}]));
  if (!seats.length) return out;
  let turn = 0;
  for (const id of Object.keys(left).sort()) {
    let n = Math.max(0, left[id] ?? 0);
    const give = (m: MemberId, k: number): void => {
      if (k <= 0) return;
      out[m]![id] = (out[m]![id] ?? 0) + k;
      n -= k;
    };
    for (const m of seats) give(m, Math.min(n, packed[m]?.counts[id] ?? 0));
    while (n > 0) give(seats[turn++ % seats.length]!, 1);
  }
  return out;
}
