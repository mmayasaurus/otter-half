import { describe, expect, it } from 'vitest';
import { rng, rngFromState, randomSeed, seedFrom, type Rng } from './rng';

// ---------------------------------------------------------------------------------------------
// An independent reference: the same generator written with BigInt and explicit mod-2^32
// arithmetic. If the production code (Math.imul / shifts) ever depended on engine-specific number
// behaviour, it would disagree with this exact-integer version.
// ---------------------------------------------------------------------------------------------
const M = 0xffffffffn;
const mul = (a: bigint, b: bigint) => (a * b) & M;
const add = (a: bigint, b: bigint) => (a + b) & M;

function referenceStream(seed: number): () => number {
  let s = BigInt(seed >>> 0);
  const fill = () => {
    s = add(s, 0x9e3779b9n);
    let z = s;
    z = mul(z ^ (z >> 16n), 0x21f0aaadn);
    z = mul(z ^ (z >> 15n), 0x735a2d97n);
    return z ^ (z >> 15n);
  };
  let a = fill();
  let b = fill();
  let c = fill();
  let d = 1n;
  const next = () => {
    const t = add(add(a, b), d);
    d = add(d, 1n);
    a = b ^ (b >> 9n);
    b = add(c, (c << 3n) & M);
    c = ((c << 21n) & M) | (c >> 11n);
    c = add(c, t);
    return Number(t);
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}

function take<T>(n: number, fn: () => T): T[] {
  return Array.from({ length: n }, fn);
}

describe('rng determinism', () => {
  it('matches golden values that must never change (async games and daily puzzles depend on them)', () => {
    const r = rng(12345);
    expect(take(6, () => r.uint32())).toEqual([3076463725, 2793540761, 2096405357, 3194884433, 303606234, 91223309]);
    const s = rng('otter-half');
    expect(take(4, () => s.uint32())).toEqual([516196610, 1449336412, 427439600, 4054618631]);
    const d = rng(7);
    expect(take(12, () => d.int(1, 6)).join(',')).toBe('6,2,1,3,4,6,1,2,4,1,1,6');
    expect(rng(99).shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).join(',')).toBe('5,2,6,9,7,4,10,1,3,8');
    expect(rng(2024).next()).toBe(0.25734546734020114);
    expect(rng(2024).range(10, 20)).toBe(12.573454673402011);
    const w = rng(5);
    expect(take(10, () => w.weighted([['a', 70], ['b', 25], ['c', 5]] as const)).join('')).toBe('aaaaabaaba');
    const p = rng('deck');
    expect(take(6, () => p.pick(['♠', '♥', '♦', '♣'])).join('')).toBe('♠♥♠♥♦♠');
    expect(rng(11).sample([1, 2, 3, 4, 5, 6, 7, 8], 3)).toEqual([2, 6, 4]);
    const c = rng(8);
    expect(take(16, () => (c.chance(0.5) ? 1 : 0)).join('')).toBe('0000110010000100');
    expect(rng(1).fork('pieces').uint32()).toBe(936594816);
    expect(rng(1).fork('cosmetic').uint32()).toBe(3722899119);
    expect(rng(3).state()).toEqual([1737994325, 3626400886, 4113085332, 13]);
  });

  it('seedFrom is a stable hash with golden values', () => {
    expect(seedFrom('a')).toBe(2038317898);
    expect(seedFrom('a', 'b')).toBe(3135105168);
    expect(seedFrom('ab')).toBe(3510823906);
    expect(seedFrom(7)).toBe(3264917568);
    expect(seedFrom('match', 3)).toBe(378112684);
    expect(seedFrom()).toBe(2872998923);
    expect(seedFrom(1.5)).toBe(181939735);
    expect(seedFrom('😀é')).toBe(2634230690);
  });

  it('agrees with an exact-integer (BigInt) reference implementation for many seeds', () => {
    const seeds = [0, 1, 2, 12345, 0x7fffffff, 0x80000000, 0xffffffff, seedFrom('x'), seedFrom('daily', '2026-12-25')];
    for (const seed of seeds) {
      const ref = referenceStream(seed);
      const r = rng(seed);
      for (let i = 0; i < 4000; i++) {
        const got = r.uint32();
        if (got !== ref()) throw new Error(`diverged from the reference at seed ${seed}, draw ${i}`);
      }
    }
  });

  it('gives the same sequence for the same seed and different ones for different seeds', () => {
    const run = (r: Rng) => [r.next(), r.int(0, 99), r.chance(0.3), r.pick(['x', 'y', 'z']), r.shuffle([1, 2, 3, 4]), r.range(-1, 1)];
    expect(run(rng('same'))).toEqual(run(rng('same')));
    expect(run(rng(42))).toEqual(run(rng(42)));
    expect(run(rng('same'))).not.toEqual(run(rng('other')));
    expect(rng(1).uint32()).not.toBe(rng(2).uint32());
    // A number and its decimal string are different seeds on purpose.
    expect(rng(5).uint32()).not.toBe(rng('5').uint32());
  });

  it('only ever produces values of the documented shape', () => {
    const r = rng('shape');
    let bad = 0;
    for (let i = 0; i < 5000; i++) {
      const u = r.uint32();
      const f = r.next();
      if (!Number.isInteger(u) || u < 0 || u > 0xffffffff || !(f >= 0 && f < 1)) bad++;
    }
    expect(bad).toBe(0);
  });

  it('state() and rngFromState() resume exactly where a generator stopped', () => {
    const r = rng('resume');
    take(37, () => r.uint32());
    const saved = JSON.parse(JSON.stringify(r.state())) as [number, number, number, number]; // through a document
    const expected = take(50, () => r.uint32());
    const resumed = rngFromState(saved);
    expect(take(50, () => resumed.uint32())).toEqual(expected);
  });

  it('clone() continues independently from the same position', () => {
    const r = rng('clone');
    take(5, () => r.next());
    const c = r.clone();
    const a = take(20, () => r.uint32());
    const b = take(20, () => c.uint32());
    expect(a).toEqual(b);
  });
});

describe('rng.fork', () => {
  it('depends on the seed and label only, not on how much the parent was used', () => {
    const fresh = rng('game');
    const used = rng('game');
    take(1000, () => used.next());
    expect(take(10, () => fresh.fork('pieces').uint32())).toEqual(take(10, () => used.fork('pieces').uint32()));
    const a = fresh.fork('pieces');
    const b = used.fork('pieces');
    expect(take(20, () => a.uint32())).toEqual(take(20, () => b.uint32()));
  });

  it('does not advance the parent, and gives unrelated streams per label', () => {
    const plain = rng('p');
    const forking = rng('p');
    const out: number[] = [];
    for (let i = 0; i < 20; i++) {
      forking.fork('cosmetic').next();
      out.push(forking.uint32());
    }
    expect(out).toEqual(take(20, () => plain.uint32()));
    const x = rng('p').fork('a');
    const y = rng('p').fork('b');
    const same = take(200, () => x.int(0, 9)).filter((v) => v === y.int(0, 9)).length;
    expect(same).toBeLessThan(50); // ~20 expected by chance
    // nested forks are stable too
    expect(rng('p').fork('a').fork(2).uint32()).toBe(rng('p').fork('a').fork(2).uint32());
    expect(rng('p').fork('a').fork(2).uint32()).not.toBe(rng('p').fork('a').fork(3).uint32());
  });
});

describe('rng.int', () => {
  it('includes both ends and never leaves the range', () => {
    const r = rng('ends');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(1, 6);
      expect(Number.isInteger(v)).toBe(true);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('handles single values, reversed bounds, negatives, fractions and huge ranges', () => {
    const r = rng('edge');
    expect(r.int(5, 5)).toBe(5);
    for (let i = 0; i < 200; i++) {
      const v = r.int(3, -3);
      expect(v >= -3 && v <= 3).toBe(true);
      const f = r.int(0.2, 2.8); // integers inside: 1, 2
      expect(f === 1 || f === 2).toBe(true);
      const big = r.int(0, 2 ** 40);
      expect(Number.isInteger(big) && big >= 0 && big <= 2 ** 40).toBe(true);
      const full = r.int(0, 0xffffffff);
      expect(full >= 0 && full <= 0xffffffff).toBe(true);
    }
    expect(r.int(0.2, 0.8)).toBe(1); // no integer inside: collapses to the lower bound's ceiling
  });

  it('is uniform (chi-square over 10 buckets, 100k draws)', () => {
    const r = rng('uniform');
    const n = 100_000;
    const counts = new Array<number>(10).fill(0);
    for (let i = 0; i < n; i++) counts[r.int(0, 9)]!++;
    const expected = n / 10;
    const chi2 = counts.reduce((sum, c) => sum + ((c - expected) * (c - expected)) / expected, 0);
    // 9 degrees of freedom: p = 0.001 at 27.9. A healthy generator sits near 9.
    expect(chi2).toBeLessThan(27.9);
  });

  it('is unbiased for ranges that do not divide 2^32 (modulo bias check)', () => {
    // 3 × 2^30 values: a naive `% n` would favour the low third 2:1.
    const r = rng('bias');
    const n = 3 * 2 ** 30;
    let low = 0;
    const draws = 60_000;
    for (let i = 0; i < draws; i++) if (r.int(0, n - 1) < 2 ** 30) low++;
    expect(low / draws).toBeGreaterThan(0.32);
    expect(low / draws).toBeLessThan(0.347);
  });
});

describe('rng distribution sanity', () => {
  it('next() has the mean and variance of a uniform variable and no obvious serial correlation', () => {
    const r = rng('moments');
    const n = 200_000;
    let sum = 0;
    let sumSq = 0;
    let prev = r.next();
    let serial = 0;
    for (let i = 0; i < n; i++) {
      const v = r.next();
      sum += v;
      sumSq += v * v;
      serial += (prev - 0.5) * (v - 0.5);
      prev = v;
    }
    const mean = sum / n;
    const variance = sumSq / n - mean * mean;
    expect(mean).toBeGreaterThan(0.497);
    expect(mean).toBeLessThan(0.503);
    expect(variance).toBeGreaterThan(1 / 12 - 0.002);
    expect(variance).toBeLessThan(1 / 12 + 0.002);
    expect(Math.abs(serial / n / (1 / 12))).toBeLessThan(0.01);
  });

  it('every output bit is set about half the time', () => {
    const r = rng('bits');
    const n = 40_000;
    const ones = new Array<number>(32).fill(0);
    for (let i = 0; i < n; i++) {
      const u = r.uint32();
      for (let b = 0; b < 32; b++) if ((u >>> b) & 1) ones[b]!++;
    }
    for (const count of ones) {
      expect(count / n).toBeGreaterThan(0.48);
      expect(count / n).toBeLessThan(0.52);
    }
  });

  it('nearby seeds give unrelated streams', () => {
    const first = new Set<number>();
    for (let seed = 0; seed < 2000; seed++) first.add(rng(seed).int(0, 999_999));
    expect(first.size).toBeGreaterThan(1990); // essentially no collisions among first draws
    let agree = 0;
    for (let seed = 0; seed < 2000; seed++) if (rng(seed).chance(0.5) === rng(seed + 1).chance(0.5)) agree++;
    expect(agree).toBeGreaterThan(900);
    expect(agree).toBeLessThan(1100);
  });

  it('chance(p) hits about p of the time and respects 0 and 1', () => {
    const r = rng('chance');
    let hits = 0;
    for (let i = 0; i < 50_000; i++) if (r.chance(0.2)) hits++;
    expect(hits / 50_000).toBeGreaterThan(0.19);
    expect(hits / 50_000).toBeLessThan(0.21);
    for (let i = 0; i < 100; i++) {
      expect(r.chance(0)).toBe(false);
      expect(r.chance(-1)).toBe(false);
      expect(r.chance(1)).toBe(true);
      expect(r.chance(2)).toBe(true);
    }
  });

  it('chance() always consumes exactly one number, whatever p is', () => {
    const a = rng('consume');
    const b = rng('consume');
    a.chance(0);
    a.chance(1);
    a.chance(0.5);
    take(3, () => b.uint32());
    expect(a.uint32()).toBe(b.uint32());
  });
});

describe('rng.shuffle / pick / sample', () => {
  it('shuffle returns a permutation in a new array and leaves the input alone', () => {
    const r = rng('perm');
    const input = Array.from({ length: 52 }, (_, i) => i);
    const frozen = Object.freeze(input.slice());
    const out = r.shuffle(frozen);
    expect(out).not.toBe(frozen);
    expect(out.slice().sort((a, b) => a - b)).toEqual(input);
    expect(out).not.toEqual(input);
    expect(r.shuffle([])).toEqual([]);
    expect(r.shuffle(['only'])).toEqual(['only']);
  });

  it('shuffle is uniform over permutations (all 24 orders of 4 items, chi-square)', () => {
    const r = rng('perm-uniform');
    const counts = new Map<string, number>();
    const n = 48_000;
    for (let i = 0; i < n; i++) {
      const key = r.shuffle([0, 1, 2, 3]).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(24);
    const expected = n / 24;
    let chi2 = 0;
    for (const c of counts.values()) chi2 += ((c - expected) * (c - expected)) / expected;
    expect(chi2).toBeLessThan(49.7); // 23 degrees of freedom, p = 0.001
  });

  it('each item lands in each position equally often', () => {
    const r = rng('positions');
    const size = 6;
    const table = Array.from({ length: size }, () => new Array<number>(size).fill(0));
    const n = 30_000;
    for (let i = 0; i < n; i++) r.shuffle([0, 1, 2, 3, 4, 5]).forEach((item, pos) => table[item]![pos]!++);
    for (const row of table) for (const c of row) expect(Math.abs(c / n - 1 / size)).toBeLessThan(0.012);
  });

  it('pick is uniform and throws on an empty array', () => {
    const r = rng('pick');
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 30_000; i++) counts[r.pick(['a', 'b', 'c'])]!++;
    for (const k of ['a', 'b', 'c']) expect(Math.abs(counts[k]! / 30_000 - 1 / 3)).toBeLessThan(0.012);
    expect(() => r.pick([])).toThrow();
  });

  it('sample returns distinct items without touching the source', () => {
    const r = rng('sample');
    const source = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = 0; i < 200; i++) {
      const s = r.sample(source, 4);
      expect(s).toHaveLength(4);
      expect(new Set(s).size).toBe(4);
      for (const v of s) expect(source).toContain(v);
    }
    expect(source).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(r.sample(source, 99).slice().sort()).toEqual(source);
    expect(r.sample(source, 0)).toEqual([]);
    expect(r.sample(source, -3)).toEqual([]);
  });
});

describe('rng.weighted', () => {
  it('follows integer weights (pairs form)', () => {
    const r = rng('weights');
    const counts: Record<string, number> = { common: 0, rare: 0, epic: 0 };
    const n = 100_000;
    for (let i = 0; i < n; i++) counts[r.weighted([['common', 70], ['rare', 25], ['epic', 5]] as const)]!++;
    expect(Math.abs(counts.common! / n - 0.7)).toBeLessThan(0.006);
    expect(Math.abs(counts.rare! / n - 0.25)).toBeLessThan(0.006);
    expect(Math.abs(counts.epic! / n - 0.05)).toBeLessThan(0.004);
  });

  it('accepts items + weights array and items + weight function, with the same result', () => {
    const items = ['a', 'b', 'c', 'd'];
    const weights = [1, 0, 3, 6];
    const x = rng('forms');
    const y = rng('forms');
    const z = rng('forms');
    for (let i = 0; i < 500; i++) {
      const viaArray = x.weighted(items, weights);
      expect(y.weighted(items, (_, index) => weights[index]!)).toBe(viaArray);
      expect(z.weighted(items.map((item, index) => [item, weights[index]!] as const))).toBe(viaArray);
      expect(viaArray).not.toBe('b'); // zero weight never wins
    }
  });

  it('follows fractional weights and ignores negative, NaN and infinite ones', () => {
    const r = rng('fractions');
    const counts = [0, 0, 0, 0, 0];
    const n = 60_000;
    for (let i = 0; i < n; i++) counts[r.weighted([0, 1, 2, 3, 4], [0.5, 1.5, -4, Number.NaN, Infinity])]!++;
    expect(counts[2]).toBe(0);
    expect(counts[3]).toBe(0);
    expect(counts[4]).toBe(0);
    expect(Math.abs(counts[0]! / n - 0.25)).toBeLessThan(0.008);
    expect(Math.abs(counts[1]! / n - 0.75)).toBeLessThan(0.008);
  });

  it('throws when nothing can win', () => {
    const r = rng('none');
    expect(() => r.weighted([])).toThrow();
    expect(() => r.weighted([['a', 0], ['b', -1]])).toThrow();
    expect(() => r.weighted(['a'], [0])).toThrow();
  });

  it('a single positive weight always wins', () => {
    const r = rng('one');
    for (let i = 0; i < 50; i++) expect(r.weighted([['x', 0], ['y', 3], ['z', 0]] as const)).toBe('y');
  });
});

describe('seedFrom / randomSeed', () => {
  it('returns uint32 and separates its parts', () => {
    const seeds = [seedFrom('a', 'bc'), seedFrom('ab', 'c'), seedFrom('abc'), seedFrom('a', 'b', 'c'), seedFrom('abc', '')];
    for (const s of seeds) expect(Number.isInteger(s) && s >= 0 && s <= 0xffffffff).toBe(true);
    expect(new Set(seeds).size).toBe(seeds.length);
    expect(seedFrom(1, 2)).not.toBe(seedFrom(2, 1));
    expect(seedFrom(1)).not.toBe(seedFrom('1'));
    expect(seedFrom(-1)).not.toBe(seedFrom(1));
  });

  it('spreads similar strings across the whole range', () => {
    const seen = new Set<number>();
    let high = 0;
    for (let i = 0; i < 5000; i++) {
      const s = seedFrom('match-' + i);
      seen.add(s);
      if (s >= 0x80000000) high++;
    }
    expect(seen.size).toBe(5000);
    expect(high).toBeGreaterThan(2350);
    expect(high).toBeLessThan(2650);
  });

  it('randomSeed gives fresh uint32 values', () => {
    const a = take(20, randomSeed);
    for (const s of a) expect(Number.isInteger(s) && s >= 0 && s <= 0xffffffff).toBe(true);
    expect(new Set(a).size).toBeGreaterThan(15);
  });
});
