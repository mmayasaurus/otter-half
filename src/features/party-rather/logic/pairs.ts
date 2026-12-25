// Split Second: which twenty pairs (spec 4.2). Deterministic for the same inputs. Pure.
import { rng } from '@/core/gamekit';
import type { Topic } from '@/kits/party-deck-kit';
import { PAIRS } from '../config';
import type { SplitPair } from './types';

export interface Pool {
  id: string;
  /** Eyebrow during the run, at most 16 characters. */
  title: string;
  /** Follow-up for a talk card, at most 80 characters. */
  talk: string;
  /** Exactly 12, each at most 22 characters. Append only: an item's id is its position. */
  items: string[];
  topics?: Topic[];
}

export interface PairOpts { n?: number; excludePools?: ReadonlySet<string>; recentKeys?: ReadonlySet<string> }

const DRAWS = 8;
const itemId = (poolId: string, index: number): string => `${poolId}.${index}`;

export function pairKey(p: { pool: string; l: string; r: string }): string {
  const index = (id: string): number => Number(id.slice(id.lastIndexOf('.') + 1));
  const [lo, hi] = index(p.l) <= index(p.r) ? [p.l, p.r] : [p.r, p.l];
  return `${p.pool}:${lo}~${hi}`;
}

export function eligiblePools(pools: readonly Pool[], excludePools: ReadonlySet<string> = new Set()): Pool[] {
  return pools.filter((p) => !excludePools.has(p.id)).sort((x, y) => (x.id < y.id ? -1 : 1));
}

/** Pools that touch a topic I would rather not meet. */
export function fencedPools(pools: readonly Pool[], fences: ReadonlySet<Topic>): Set<string> {
  return new Set(pools.filter((p) => p.topics?.some((t) => fences.has(t))).map((p) => p.id));
}

export function generatePairs(seed: string, pools: readonly Pool[], opts: PairOpts = {}): SplitPair[] {
  const { n = PAIRS, excludePools, recentKeys = new Set<string>() } = opts;
  const root = rng(seed);
  const order = root.shuffle(eligiblePools(pools, excludePools));
  const left = new Map(order.map((p) => [p.id, p.items.map((_, i) => i)]));
  const out: SplitPair[] = [];
  for (let slot = 0; out.length < n; slot++) {
    let supplied = false;
    for (const pool of order) {
      if (out.length >= n) break;
      const free = left.get(pool.id)!;
      if (free.length < 2) continue;
      const r = root.fork(`${pool.id}:${slot}`);
      let two: number[] = [];
      for (let draw = 0; draw < DRAWS; draw++) {
        two = r.shuffle(free).slice(0, 2);
        if (!recentKeys.has(pairKey({ pool: pool.id, l: itemId(pool.id, two[0]!), r: itemId(pool.id, two[1]!) }))) break;
      }
      if (r.chance(0.5)) two.reverse();
      const [l, right] = two as [number, number];
      left.set(pool.id, free.filter((i) => i !== l && i !== right));
      const pair: SplitPair = {
        pool: pool.id, l: itemId(pool.id, l), r: itemId(pool.id, right),
        title: pool.title, lt: pool.items[l]!, rt: pool.items[right]!,
      };
      if (pool.topics?.length) pair.topics = [...pool.topics];
      out.push(pair);
      supplied = true;
    }
    if (!supplied) break;
  }
  return out;
}
