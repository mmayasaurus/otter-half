import type { RollPurpose } from './types';

/** A 32-bit string hash with a strong final mix. Identical on every phone. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A keyed roll: an integer in [0, n). The product stays under 2^53 for n up to 2^21, so the result is exact. */
export function rollInt(seed: string, key: string, n: number): number {
  if (!(n >= 1)) return 0;
  return Math.floor((hash32(seed + '|' + key) * Math.floor(n)) / 4294967296);
}

export function rollKey(scope: string, id: string, round: number, actor: string, purpose: RollPurpose, n?: number): string {
  return `${scope}:${id}|r${round}|${actor}|${purpose}` + (n === undefined ? '' : '#' + n);
}

/** mulberry32 from a numeric seed; each call returns a uint32. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

export function stream(seed: string, name: string): () => number {
  return mulberry32(hash32(seed + '|' + name));
}

export function streamInt(next: () => number, n: number): number {
  return Math.floor((next() * n) / 4294967296);
}

/** Fisher-Yates on a copy. */
export function shuffled<T>(next: () => number, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = streamInt(next, i + 1);
    const t = out[i]!;
    out[i] = out[j]!;
    out[j] = t;
  }
  return out;
}

const weightOf = (w: number): number => (w >= 1 ? Math.floor(w) : 0);

/** Weighted pick; weights under 1 are skipped. An empty or all-zero list gives `entries[0]`. */
export function pickWeighted<T extends { weight: number }>(seed: string, key: string, entries: readonly T[]): T {
  let total = 0;
  for (const e of entries) total += weightOf(e.weight);
  if (total < 1) return entries[0]!;
  let x = rollInt(seed, key, total);
  for (const e of entries) {
    const w = weightOf(e.weight);
    if (x < w) return e;
    x -= w;
  }
  return entries[entries.length - 1]!;
}
