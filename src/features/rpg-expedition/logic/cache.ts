// The two baskets of a cache. Drawn from the run's own seed, so both phones see the same two without a write.
import { stream, streamInt } from '@/kits/rpg-engine';
import type { Id } from '@/kits/rpg-engine';

export interface Basket { materialId: Id; n: number }
const POOL: { materialId: Id; n: number; from: number }[] = [
  { materialId: 'spare-line', n: 4, from: 0 }, { materialId: 'tumbled-glass', n: 3, from: 0 },
  { materialId: 'weathered-plank', n: 2, from: 0 }, { materialId: 'ember-salt', n: 1, from: 5 },
];
export function basketsOf(seedKey: string, chapterIndex: number): [Basket, Basket] {
  const next = stream(seedKey, 'cache-baskets');
  const pool = POOL.filter((b) => chapterIndex >= b.from).map(({ materialId, n }) => ({ materialId, n }));
  const [one] = pool.splice(streamInt(next, pool.length), 1);
  const [two] = pool.splice(streamInt(next, pool.length), 1);
  return [one!, two!];
}
