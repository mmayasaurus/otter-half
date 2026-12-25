// The private integer stream every generator runs on (spec 4.1). Bit-exact on every phone: 32-bit integer
// maths only, one single draw from the caller's rng per generator call.
import type { Rng } from './types';

/** Code-unit string order. The only string comparator this kit uses. */
export const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Returns unsigned 32-bit integers. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/** Kit-local seeded source of floats in [0, 1). For tests, scripts, and callers with no Game kit rng. */
export function forgeRng(seed: number): { next(): number } {
  const u32 = mulberry32(seed);
  return { next: () => u32() / 4294967296 };
}

export interface Stream {
  u32(): number;
  /** An integer in [0, n). Exact for n < 2^21. */
  below(n: number): number;
  pick<T>(list: readonly T[]): T;
  /** Fisher-Yates, in place, high index first. */
  shuffle<T>(list: T[]): T[];
  /** Integer cumulative weights in, an index out. */
  weighted(cumulative: readonly number[]): number;
}

export function streamFrom(u32: () => number): Stream {
  const below = (n: number) => Math.floor((u32() * n) / 4294967296);
  return {
    u32,
    below,
    pick: (list) => list[below(list.length)],
    shuffle(list) {
      for (let i = list.length - 1; i >= 1; i--) {
        const j = below(i + 1);
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    },
    weighted(cumulative) {
      const x = below(cumulative[cumulative.length - 1]);
      let i = 0;
      while (cumulative[i] <= x) i++;
      return i;
    },
  };
}

/** Opens the private stream. This is the ONLY draw a generator makes from the caller's rng. */
export function openStream(rng: Rng): Stream {
  const f = typeof rng === 'function' ? rng() : rng.next();
  return streamFrom(mulberry32(Math.floor(f * 4294967296) >>> 0));
}

/** Mixes two 32-bit integers into a seed. */
export function mix(a: number, b: number): number {
  let h = (a ^ Math.imul(b + 0x7f4a7c15, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Unsigned 32-bit FNV-1a over a string of ASCII characters. */
export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
