// The order of a tide: a hash ordering (not a shuffle), so content updates insert or drop a card without
// moving any other, plus a guard that keeps the last dealt cards away from both ends of a new tide.
import { GUARD } from '../constants';
import { hash32 } from '../hash';

export function orderForCycle(ids: string[], seed: string, cycle: number, guard: string[]): string[] {
  const keyed = ids.map((id) => ({ id, h: hash32(seed + '|' + cycle + '|' + id) }));
  keyed.sort((a, b) => (a.h - b.h) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const sorted = keyed.map((k) => k.id);
  if (guard.length === 0) return sorted;
  const g = new Set(guard);
  const n: string[] = [];
  for (const id of sorted) if (!g.has(id)) n.push(id);
  if (n.length === sorted.length) return sorted;
  const e = Math.min(GUARD, Math.floor(n.length / 2));
  const head = new Set(n.slice(0, e));
  const tail = new Set(n.slice(n.length - e));
  const out: string[] = n.slice(0, e);
  for (const id of sorted) if (!head.has(id) && !tail.has(id)) out.push(id);
  for (const id of n.slice(n.length - e)) out.push(id);
  return out;
}

/** The dealer's walking direction: the member whose id sorts first walks from the front, the other from the
 *  back, so two phones dealing at once cannot meet until the tide is nearly done. */
export function orientFor(order: string[], meId: string, memberIds: readonly string[]): string[] {
  const first = memberIds.slice().sort()[0];
  return first === undefined || first === meId ? order : order.slice().reverse();
}
