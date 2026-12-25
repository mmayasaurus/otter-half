// Stable choice: the same seed picks the same thing on both phones.

/** 32-bit FNV-1a over UTF-16 code units. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Plain code-unit order, the same on every phone whatever its language. */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Order ids by their hash under a seed; equal hashes fall back to the id itself. */
export function compareSeeded(seed: string, a: string, b: string): number {
  return hash32(`${seed}|${a}`) - hash32(`${seed}|${b}`) || compareText(a, b);
}

/** The best item by score, ties broken by the seeded hash of its id. Undefined for an empty list. */
export function bestBy<T>(items: readonly T[], score: (t: T) => number, idOf: (t: T) => string, seed: string): T | undefined {
  let best: T | undefined;
  let bestScore = -Infinity;
  for (const item of items) {
    const s = score(item);
    if (best === undefined || s > bestScore || (s === bestScore && compareSeeded(seed, idOf(item), idOf(best)) < 0)) {
      best = item;
      bestScore = s;
    }
  }
  return best;
}

/** One entry of a non-empty bank, chosen by seed and slot. */
export function pickFrom<T>(bank: readonly T[], seed: string, slot: string): T {
  return bank[hash32(`${seed}#${slot}`) % bank.length];
}
