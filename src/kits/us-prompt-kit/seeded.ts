// The kit's own deterministic generator (spec section 4.5): FNV-1a 32-bit hash of the seed string feeding
// mulberry32. Dealing never depends on another module's algorithm, so both phones always agree.

export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Seeded {
  /** Uniform in [0, 1). */
  next(): number;
  /** `list[floor(next() * list.length)]`; throws on an empty list. */
  pick<T>(list: readonly T[]): T;
  /** A shuffled copy (Fisher-Yates); the input is untouched. */
  shuffle<T>(list: readonly T[]): T[];
}

export function seeded(seed: string): Seeded {
  const next = mulberry32(hash32(seed));
  return {
    next,
    pick<T>(list: readonly T[]): T {
      if (list.length === 0) throw new Error('seeded.pick: empty list');
      return list[Math.floor(next() * list.length)]!;
    },
    shuffle<T>(list: readonly T[]): T[] {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i]!;
        out[i] = out[j]!;
        out[j] = tmp;
      }
      return out;
    },
  };
}
