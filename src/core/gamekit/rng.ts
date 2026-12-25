// Seeded random numbers that produce the SAME sequence on every phone, browser and JS engine.
//
// Everything here is built from 32-bit integer arithmetic (Math.imul, shifts, xor) and exact
// IEEE-754 operations, never from Math.random, Math.sin or other engine-dependent functions.
// Generator: sfc32 (public-domain "small fast counting" generator, 128 bits of state), seeded
// through a string/number hash so that any seed — a match id, 'YYYY-MM-DD', 42 — works.

/** Four unsigned 32-bit words: a generator's complete position. JSON-safe — store it in a document. */
export type RngState = readonly [number, number, number, number];

export type Seed = string | number;

export interface Rng {
  /** The uint32 this generator was created from (what `fork` derives from). */
  readonly seed: number;
  /** Next float in [0, 1) with 32 bits of resolution. */
  next(): number;
  /** Next unsigned 32-bit integer (0 … 4294967295). */
  uint32(): number;
  /** Uniform integer in [min, max], BOTH ends included. Unbiased. `int(1, 6)` is a die. */
  int(min: number, max: number): number;
  /** Uniform float in [min, max). */
  range(min: number, max: number): number;
  /** One element of a non-empty array. Throws on an empty array. */
  pick<T>(items: readonly T[]): T;
  /** A shuffled COPY (Fisher–Yates); the input is not modified. */
  shuffle<T>(items: readonly T[]): T[];
  /** `n` distinct elements in random order (all of them, shuffled, when n ≥ length). */
  sample<T>(items: readonly T[], n: number): T[];
  /** True with probability `p` (p ≤ 0 → never, p ≥ 1 → always). Always consumes one number. */
  chance(p: number): boolean;
  /**
   * Pick by weight. Either `weighted([['common', 70], ['rare', 25], ['epic', 5]])` or
   * `weighted(items, weights)` / `weighted(items, (item) => weight)`. Non-positive weights never win.
   * Throws when no weight is positive. Prefer integer weights for synced decisions.
   */
  weighted<T>(table: ReadonlyArray<readonly [T, number]>): T;
  weighted<T>(items: readonly T[], weights: readonly number[] | ((item: T, index: number) => number)): T;
  /**
   * An independent named stream: `const pieces = r.fork('pieces'), fx = r.fork('cosmetic')`.
   * The fork depends only on this generator's seed and the label — NOT on how many numbers have been
   * drawn from the parent — so drawing extra cosmetic numbers can never desynchronise gameplay.
   */
  fork(label: Seed): Rng;
  /** Snapshot of the current position (store it, restore later with `rngFromState`). */
  state(): RngState;
  /** A copy at the same position; advancing one does not affect the other. */
  clone(): Rng;
}

const UINT32 = 4294967296;

/** FNV-1a over UTF-16 code units, finished with a murmur-style avalanche. Stable everywhere. */
function hashString(text: string, h: number): number {
  let x = h >>> 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    x = Math.imul(x ^ (code & 0xff), 0x01000193);
    x = Math.imul(x ^ (code >>> 8), 0x01000193);
  }
  return avalanche(x);
}

function avalanche(h: number): number {
  let x = h >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

function hashPart(part: Seed, h: number): number {
  if (typeof part === 'number') {
    if (Number.isInteger(part) && part >= 0 && part < UINT32) {
      // Integers hash by value so seedFrom(7) is stable and cheap.
      return avalanche(Math.imul(h ^ (part >>> 0), 0x9e3779b1) + 0x7f4a7c15);
    }
    // Other numbers hash by their decimal text. Number → string is exact and standardised.
    return hashString('n' + String(part), h);
  }
  return hashString('s' + part, h);
}

/**
 * Hash any number of strings / numbers into one uint32 seed. Stable across devices and releases:
 * `seedFrom(matchId, 'round', 3)`. Order matters; `seedFrom('a', 'b') !== seedFrom('ab')`.
 */
export function seedFrom(...parts: Seed[]): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < parts.length; i++) {
    h = hashPart(parts[i]!, Math.imul(h ^ (i + 1), 0x01000193) >>> 0);
  }
  return avalanche(h ^ parts.length);
}

/** A fresh, NON-deterministic seed for "new game" — share it with the partner to replay the same game. */
export function randomSeed(): number {
  try {
    const c = globalThis.crypto;
    if (c && typeof c.getRandomValues === 'function') {
      return c.getRandomValues(new Uint32Array(1))[0]!;
    }
  } catch {
    /* no crypto available: fall through */
  }
  return Math.floor(Math.random() * UINT32) >>> 0;
}

/** splitmix32: expands one uint32 into a well-mixed sequence, used to fill the sfc32 state. */
function splitmix(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return (z ^ (z >>> 15)) >>> 0;
  };
}

function make(seed: number, initial: RngState | null): Rng {
  let a: number;
  let b: number;
  let c: number;
  let d: number;
  if (initial) {
    a = initial[0] >>> 0;
    b = initial[1] >>> 0;
    c = initial[2] >>> 0;
    d = initial[3] >>> 0;
  } else {
    const fill = splitmix(seed);
    a = fill();
    b = fill();
    c = fill();
    d = 1;
    // Warm-up: the first outputs of sfc32 correlate with the seed words.
    for (let i = 0; i < 12; i++) uint32();
  }

  function uint32(): number {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  }

  /** Unbiased integer in [0, n) for 1 ≤ n ≤ 2^32, by rejection sampling. */
  function below(n: number): number {
    if (n <= 1) return 0;
    if (n >= UINT32) return uint32();
    const limit = UINT32 - (UINT32 % n);
    let v = uint32();
    while (v >= limit) v = uint32();
    return v % n;
  }

  function int(min: number, max: number): number {
    // Arguments may come in either order; a range holding no integer collapses to its lower bound.
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.max(lo, Math.floor(Math.max(min, max)));
    const span = hi - lo + 1;
    if (span > UINT32) {
      // Wider than 32 bits: combine two draws (53 bits). Still deterministic.
      const high = uint32() >>> 11;
      const low = uint32();
      return lo + Math.floor(((high * UINT32 + low) / 9007199254740992) * span);
    }
    return lo + below(span);
  }

  function shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = below(i + 1);
      const tmp = out[i]!;
      out[i] = out[j]!;
      out[j] = tmp;
    }
    return out;
  }

  function weighted<T>(
    first: ReadonlyArray<readonly [T, number]> | readonly T[],
    second?: readonly number[] | ((item: T, index: number) => number),
  ): T {
    const n = first.length;
    const items: T[] = new Array(n);
    const weights: number[] = new Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) {
      let item: T;
      let w: number;
      if (second === undefined) {
        const pair = (first as ReadonlyArray<readonly [T, number]>)[i]!;
        item = pair[0];
        w = pair[1];
      } else {
        item = (first as readonly T[])[i]!;
        w = typeof second === 'function' ? second(item, i) : (second[i] ?? 0);
      }
      if (!(w > 0) || !Number.isFinite(w)) w = 0;
      items[i] = item;
      weights[i] = w;
      total += w;
    }
    if (!(total > 0)) throw new Error('rng.weighted: no item has a positive weight');
    let allInts = Number.isSafeInteger(total);
    for (let i = 0; allInts && i < n; i++) allInts = Number.isInteger(weights[i]!);
    // Integer tables take an exact integer roll; fractional tables take a float roll.
    let roll = allInts && total <= UINT32 ? below(total) : (uint32() / UINT32) * total;
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = weights[i]!;
      if (w <= 0) continue;
      last = i;
      if (roll < w) return items[i]!;
      roll -= w;
    }
    return items[last]!; // only reachable through float rounding on the final bucket
  }

  const self: Rng = {
    seed,
    next: () => uint32() / UINT32,
    uint32,
    int,
    range: (min, max) => min + (uint32() / UINT32) * (max - min),
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('rng.pick: empty array');
      return items[below(items.length)]!;
    },
    shuffle,
    sample<T>(items: readonly T[], n: number): T[] {
      const count = Math.max(0, Math.min(items.length, Math.floor(n)));
      const pool = items.slice();
      // Partial Fisher–Yates from the front: only `count` swaps.
      for (let i = 0; i < count; i++) {
        const j = i + below(pool.length - i);
        const tmp = pool[i]!;
        pool[i] = pool[j]!;
        pool[j] = tmp;
      }
      pool.length = count;
      return pool;
    },
    chance: (p) => uint32() / UINT32 < p,
    weighted: weighted as Rng['weighted'],
    fork: (label) => make(seedFrom(seed, 'fork', label), null),
    state: () => [a >>> 0, b >>> 0, c >>> 0, d >>> 0],
    clone: () => make(seed, [a, b, c, d]),
  };
  return self;
}

/**
 * Create a deterministic generator. The same seed gives the same sequence on both phones, forever.
 *
 *     const r = rng(match.id);          // or rng(dailySeed('arcade-blocks')), rng(1234)
 *     r.int(1, 6); r.pick(deck); r.shuffle(deck); r.chance(0.1); r.fork('cosmetic');
 */
export function rng(seed: Seed): Rng {
  return make(typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed < UINT32 ? seed : seedFrom(seed), null);
}

/** Continue a generator from a stored `state()` (optionally keeping the original seed for `fork`). */
export function rngFromState(state: RngState, seed = 0): Rng {
  return make(seed >>> 0, state);
}
