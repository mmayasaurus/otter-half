// Which pieces come in a housewarming crate (spec 4.10). Pure.
import { rng } from '@/core/gamekit';
import type { ItemId, Zone } from '../types';

export interface PoolItem { id: ItemId; zone: Zone; starter: boolean; price: number }

export const MINE_WANTS: readonly Zone[] = ['floor', 'wall', 'rug'];
export const RAFT_WANTS: readonly Zone[] = ['floor', 'hang', 'wall'];
const PER_ZONE = 3;

/**
 * The pool: starter pieces first, topped up per wanted zone with the least expensive common ones, minus everything
 * already owned (the goods kit hands out part of the starter set by itself, and a second copy would not be a gift).
 */
export function cratePool(items: readonly PoolItem[], wants: readonly Zone[], owned: ReadonlySet<ItemId>): PoolItem[] {
  const fresh = items.filter((i) => !owned.has(i.id));
  const pool = new Map<ItemId, PoolItem>();
  for (const item of fresh) if (item.starter) pool.set(item.id, item);
  for (const zone of new Set(wants)) {
    const here = [...pool.values()].filter((i) => i.zone === zone).length;
    const more = fresh.filter((i) => i.zone === zone && !pool.has(i.id)).sort((a, b) => a.price - b.price || (a.id < b.id ? -1 : 1));
    for (const item of more.slice(0, Math.max(0, PER_ZONE - here))) pool.set(item.id, item);
  }
  return [...pool.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

export function pickCrate(pool: readonly Pick<PoolItem, 'id' | 'zone'>[], seed: string, wantZones: readonly Zone[], exclude: readonly ItemId[] = []): ItemId[] {
  const left = pool.filter((i) => !exclude.includes(i.id));
  const chosen: (ItemId | null)[] = wantZones.map((zone, i) => {
    const options = left.filter((item) => item.zone === zone);
    if (!options.length) return null;
    const pick = rng(seed).fork(`${zone}:${i}`).pick(options);
    left.splice(left.indexOf(pick), 1);
    return pick.id;
  });
  return chosen.flatMap((id, i) => {
    if (id) return [id];
    if (!left.length) return [];
    const pick = rng(seed).fork(`any:${i}`).pick(left);
    left.splice(left.indexOf(pick), 1);
    return [pick.id];
  });
}
