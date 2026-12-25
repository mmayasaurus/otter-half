import { describe, expect, it } from 'vitest';
import { fork, hash32, newSeed, nextInt, nextInts, seedWords, shuffled, u32 } from './seed';
import { SEED_WORDS } from './seedWords';

describe('golden vectors (must never change)', () => {
  it('hash32', () => {
    expect(hash32('otter')).toBe(2052959513);
    expect(hash32('')).toBe(2872998923);
  });
  it('u32', () => {
    expect([0, 1, 2, 3, 4].map((n) => u32('otter', n))).toEqual([4156010688, 1052612362, 985807441, 2204956040, 524471358]);
  });
  it('nextInts', () => {
    expect(nextInts({ seed: 'otter', n: 0 }, 10, 6)).toEqual([[0, 4, 1, 2, 0, 2, 3, 3, 4, 3], { seed: 'otter', n: 10 }]);
  });
  it('shuffled', () => {
    expect(shuffled({ seed: 'otter', n: 0 }, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual([[3, 4, 5, 7, 2, 6, 0, 9, 1, 8], { seed: 'otter', n: 9 }]);
  });
  it('fork', () => {
    expect(nextInts(fork({ seed: 'otter', n: 7 }, 'deal1'), 5, 52)).toEqual([[46, 48, 10, 19, 1], { seed: 'otter/deal1', n: 5 }]);
  });
});

describe('streams', () => {
  it('fork does not depend on how far the cursor has moved', () => {
    expect(fork({ seed: 'a', n: 0 }, 'x')).toEqual(fork({ seed: 'a', n: 99 }, 'x'));
  });
  it('is the same drawn one by one or all at once', () => {
    let cur = { seed: 'step', n: 0 };
    const one: number[] = [];
    for (let i = 0; i < 20; i++) {
      const [v, next] = nextInt(cur, 52);
      one.push(v);
      cur = next;
    }
    expect(nextInts({ seed: 'step', n: 0 }, 20, 52)).toEqual([one, cur]);
  });
  it('rolls fair dice: 120,000 from 200 seeds', () => {
    const count = [0, 0, 0, 0, 0, 0];
    for (let s = 0; s < 200; s++) for (const v of nextInts({ seed: `fair-${s}`, n: 0 }, 600, 6)[0]) count[v]! += 1;
    const chi = count.reduce((sum, n) => sum + (n - 20000) ** 2 / 20000, 0);
    expect(chi).toBeLessThan(20);
  });
  it('rejects impossible ranges and counts', () => {
    for (const max of [0, -1, 1.5, NaN, 2 ** 31 + 1]) expect(() => nextInts({ seed: 'x', n: 0 }, 1, max)).toThrow(RangeError);
    for (const count of [-1, 0.5]) expect(() => nextInts({ seed: 'x', n: 0 }, count, 6)).toThrow(RangeError);
    expect(nextInts({ seed: 'x', n: 3 }, 0, 6)).toEqual([[], { seed: 'x', n: 3 }]);
    expect(nextInts({ seed: 'x', n: 0 }, 3, 2 ** 31)[0].every((v) => v >= 0 && v < 2 ** 31)).toBe(true);
  });
  it('shuffles a copy and keeps every item', () => {
    const items = Object.freeze(Array.from({ length: 52 }, (_, i) => i));
    const [out] = shuffled({ seed: 'deck', n: 0 }, items);
    expect(out).not.toEqual(items);
    expect([...out].sort((a, b) => a - b)).toEqual(items);
    expect(shuffled({ seed: 'deck', n: 4 }, [])).toEqual([[], { seed: 'deck', n: 4 }]);
  });
});

describe('seeds and words', () => {
  it('makes 21-character seeds that differ', () => {
    const seeds = Array.from({ length: 50 }, () => newSeed('m1'));
    for (const s of seeds) expect(s).toMatch(/^[0-9a-z]{21}$/);
    expect(new Set(seeds).size).toBe(50);
  });
  it('has 256 distinct plain words', () => {
    expect(SEED_WORDS).toHaveLength(256);
    expect(new Set(SEED_WORDS).size).toBe(256);
    for (const w of SEED_WORDS) expect(w).toMatch(/^[a-z]{3,9}$/);
  });
  it('names a seed with four stable words', () => {
    expect(seedWords('otter')).toEqual(seedWords('otter'));
    expect(seedWords('otter')).toHaveLength(4);
    expect(seedWords('otter')).not.toEqual(seedWords('ottes'));
  });
});
