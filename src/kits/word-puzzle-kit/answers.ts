import type { Dictionary, Word } from '@/kits/word-kit';
import { mix, mulberry32, openStream, streamFrom } from './stream';
import type { Rng } from './types';

const pools = new WeakMap<Dictionary, Map<number, readonly Word[]>>();

/** Common words of this length that are not denied, in dictionary order. Cached per dictionary. */
export function answerPool(dict: Dictionary, length: number): readonly Word[] {
  if (!Number.isInteger(length) || length < 4 || length > 8) {
    throw new RangeError(`answerPool: length must be 4 to 8, got ${length}`);
  }
  let byLength = pools.get(dict);
  if (!byLength) pools.set(dict, (byLength = new Map()));
  let pool = byLength.get(length);
  if (!pool) {
    pool = Object.freeze(dict.common(length).filter((w) => !dict.isDenied(w)));
    byLength.set(length, pool);
  }
  if (pool.length === 0) throw new RangeError(`answerPool: this dictionary has no common ${length}-letter words`);
  return pool;
}

/** Uniform pick from the pool, skipping `avoid`. If `avoid` covers the whole pool it is ignored. */
export function pickAnswer(
  dict: Dictionary, rng: Rng, opts: { length: number; avoid?: ReadonlySet<Word> },
): Word {
  const pool = answerPool(dict, opts.length);
  const stream = openStream(rng);
  const { avoid } = opts;
  if (!avoid || avoid.size === 0) return stream.pick(pool);
  for (let i = 0; i < 50; i++) {
    const word = stream.pick(pool);
    if (!avoid.has(word)) return word;
  }
  const from = stream.below(pool.length);
  for (let i = 0; i < pool.length; i++) {
    const word = pool[(from + i) % pool.length];
    if (!avoid.has(word)) return word;
  }
  return pool[from];
}

// The last few permutations, so walking through a cycle day by day does not reshuffle every time.
const permCache: { n: number; seed: number; cycle: number; perm: readonly number[] }[] = [];

function rawPermutation(n: number, seed: number, cycle: number): readonly number[] {
  const hit = permCache.find((p) => p.n === n && p.seed === seed && p.cycle === cycle);
  if (hit) return hit.perm;
  const list = Array.from({ length: n }, (_, i) => i);
  const perm = streamFrom(mulberry32(mix(seed, cycle))).shuffle(list);
  permCache.unshift({ n, seed, cycle, perm });
  permCache.length = Math.min(permCache.length, 4);
  return perm;
}

/** Index into a list of `listLength` items that never repeats within a cycle of `listLength` positions. */
export function seededIndex(listLength: number, cycleSeed: number, position: number): number {
  const n = listLength;
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`seededIndex: listLength must be 1 or more, got ${n}`);
  if (!Number.isInteger(position)) throw new RangeError(`seededIndex: position must be an integer, got ${position}`);
  if (n === 1) return 0;
  const cycle = Math.floor(position / n);
  const slot = ((position % n) + n) % n;
  const perm = rawPermutation(n, cycleSeed, cycle);
  // The last item of one cycle is never the first of the next: swap the first two entries when it would be.
  if (n >= 3 && slot < 2 && perm[0] === rawPermutation(n, cycleSeed, cycle - 1)[n - 1]) return perm[1 - slot];
  return perm[slot];
}

/** The no-repeat daily answer: `position` is usually a day number. */
export function pickAnswerAt(
  dict: Dictionary, opts: { length: number; cycleSeed: number; position: number },
): Word {
  const pool = answerPool(dict, opts.length);
  return pool[seededIndex(pool.length, opts.cycleSeed, opts.position)];
}
