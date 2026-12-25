// Seeded randomness local to this kit: a string hash and a small 32-bit generator. Deliberately not the game
// kit's generator, so the pure files run in plain node tests and a seed's story can never shift under us.

/** FNV-1a, 32 bit, over UTF-16 code units. Always a non-negative integer. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // one avalanche round so short strings that differ in one character land far apart
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export interface Seeded {
  /** uniform in [0, 1) */
  next(): number;
  /** integer in [min, max], both inclusive */
  int(min: number, max: number): number;
  /** one member; throws on an empty list */
  pick<T>(items: readonly T[]): T;
  /** a shuffled copy */
  shuffle<T>(items: readonly T[]): T[];
  /** an independent generator; the same label always gives the same stream, whatever was drawn before */
  fork(label: string): Seeded;
}

function make(seedText: string): Seeded {
  let s = hash(seedText) || 0x9e3779b9;
  const next = (): number => {
    // mulberry32
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min, max) {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('seeded.pick: empty list');
      return items[Math.floor(next() * items.length)] as T;
    },
    shuffle<T>(items: readonly T[]): T[] {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i] as T;
        out[i] = out[j] as T;
        out[j] = tmp;
      }
      return out;
    },
    fork(label) {
      return make(seedText + '\u0001' + label);
    },
  };
}

/** A deterministic generator for a seed string. */
export function rng(seed: string): Seeded {
  return make(String(seed));
}

/** Weighted pick. Non-positive and non-finite weights count as zero; if every weight is zero the pick is uniform. */
export function weightedPick<T>(items: readonly T[], weights: readonly number[], r: Seeded): T {
  if (items.length === 0) throw new Error('weightedPick: empty list');
  const clean = items.map((_, i) => {
    const w = weights[i];
    return typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 0;
  });
  const total = clean.reduce((a, b) => a + b, 0);
  if (total <= 0) return r.pick(items);
  let roll = r.next() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= clean[i] as number;
    if (roll < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}
