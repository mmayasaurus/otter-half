import { describe, expect, it } from 'vitest';
import { answerPool, pickAnswer, pickAnswerAt, seededIndex } from './answers';
import { forgeRng } from './stream';
import { fixtureDictionary, smallDictionary } from './testing/fixture';

const dict = fixtureDictionary();
const range = (n: number, from = 0) => Array.from({ length: n }, (_, i) => i + from);

describe('answerPool', () => {
  it('holds common words only, sorted, none denied', () => {
    for (const n of [4, 5, 6, 7, 8]) {
      const pool = answerPool(dict, n);
      expect(pool.length).toBeGreaterThan(15);
      expect(pool.every((w) => w.length === n && dict.isCommon(w) && !dict.isDenied(w))).toBe(true);
      expect(answerPool(dict, n)).toBe(pool);
    }
  });
  it('refuses lengths it cannot serve', () => {
    expect(() => answerPool(dict, 3)).toThrow(RangeError);
    expect(() => answerPool(dict, 9)).toThrow(RangeError);
    expect(() => answerPool(smallDictionary({ words: ['otter'], common: ['otter'] }), 6)).toThrow(RangeError);
  });
});

describe('pickAnswer', () => {
  it('skips avoided words, even when only one is left', () => {
    const pool = answerPool(dict, 8);
    const avoid = new Set(pool.filter((w) => w !== 'umbrella'));
    for (let seed = 0; seed < 50; seed++) expect(pickAnswer(dict, forgeRng(seed), { length: 8, avoid })).toBe('umbrella');
  });
  it('ignores `avoid` when it covers everything', () => {
    const pool = answerPool(dict, 8);
    expect(pool).toContain(pickAnswer(dict, forgeRng(1), { length: 8, avoid: new Set(pool) }));
  });
  it('reaches the whole pool', () => {
    const pool = answerPool(dict, 7);
    const seen = new Set(range(1500).map((seed) => pickAnswer(dict, forgeRng(seed), { length: 7 })));
    expect(seen.size).toBe(pool.length);
  });
});

describe('seededIndex', () => {
  it('matches the golden rows', () => {
    const row = (n: number, seed: number, count: number, from = 0) => range(count, from).map((p) => seededIndex(n, seed, p));
    expect(row(10, 12345, 10)).toEqual([4, 0, 9, 7, 2, 3, 8, 6, 5, 1]);
    expect(row(10, 12345, 10, 10)).toEqual([4, 1, 0, 7, 3, 5, 2, 6, 8, 9]);
    expect(row(5, 7, 10)).toEqual([4, 2, 3, 1, 0, 3, 0, 4, 1, 2]);
  });
  it.each([1, 2, 3, 7, 366])('visits every index once per cycle, n = %i', (n) => {
    for (const seed of [0, 99, 4000000000]) {
      let last: number | null = null;
      for (let cycle = -3; cycle < 6; cycle++) {
        const visit = range(n, cycle * n).map((p) => seededIndex(n, seed, p));
        expect(new Set(visit).size).toBe(n);
        expect(Math.min(...visit)).toBe(0);
        expect(Math.max(...visit)).toBe(n - 1);
        if (n >= 3 && last !== null) expect(visit[0]).not.toBe(last);
        last = visit[n - 1];
      }
    }
  });
  it('rejects nonsense', () => {
    expect(() => seededIndex(0, 1, 0)).toThrow(RangeError);
    expect(() => seededIndex(5, 1, 0.5)).toThrow(RangeError);
  });
  it('pickAnswerAt walks the pool without repeats', () => {
    const n = answerPool(dict, 6).length;
    const words = range(n).map((position) => pickAnswerAt(dict, { length: 6, cycleSeed: 5, position }));
    expect(new Set(words).size).toBe(n);
  });
});
