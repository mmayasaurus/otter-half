import { describe, expect, it } from 'vitest';
import { DIVE_MS } from '../config';
import { coopScore, diveLeft, isCleared, percent, poolFinal, remainingByLength, spentOf, starsFor, starText, starThresholds } from './coop';
import type { FoundDoc } from './types';

const f = (w: string, by: string, pts: number): FoundDoc => ({ w, by, pts, at: 0 });

describe('stars', () => {
  it('lights at 40, 60 and 80 per cent, rounded up', () => {
    expect(starThresholds(120)).toEqual([48, 72, 96]);
    expect(starThresholds(101)).toEqual([41, 61, 81]);
    expect([47, 48, 71, 72, 95, 96, 400].map((s) => starsFor(s, 120))).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect(starsFor(0, 0)).toBe(0);
  });
  it('lets the percentage run past a hundred', () => {
    expect([percent(0, 120), percent(119, 120), percent(150, 120), percent(5, 0)]).toEqual([0, 99, 125, 0]);
    expect([0, 2, 3].map(starText)).toEqual(['☆☆☆', '★★☆', '★★★']);
  });
});

describe('what is left', () => {
  it('counts unfound words by length', () => {
    expect(remainingByLength(['tide', 'sand', 'rocky', 'pool'], new Set(['sand']))).toEqual([[4, 2], [5, 1]]);
    expect(remainingByLength(['tide'], new Set(['tide']))).toEqual([]);
  });
  it('knows a cleared pool', () => {
    expect(isCleared(['tide', 'sand'], new Set(['tide', 'sand', 'zax']))).toBe(true);
    expect(isCleared(['tide', 'sand'], new Set(['tide']))).toBe(false);
    expect(isCleared([], new Set())).toBe(false);
  });
});

describe('the dive', () => {
  it('trusts the larger memory and never overspends', () => {
    expect(spentOf(4000, 9000)).toBe(9000);
    expect(spentOf(undefined, undefined)).toBe(0);
    expect(spentOf(DIVE_MS + 5)).toBe(DIVE_MS);
    expect(diveLeft(spentOf(1000))).toBe(DIVE_MS - 1000);
    expect(spentOf(Number.NaN, -4)).toBe(0);
  });
});

describe('poolFinal', () => {
  it('adds up both nets the same way on either phone', () => {
    const found = [f('tide', 'b', 2), f('sandy', 'a', 4), f('and', 'b', 1)];
    const final = poolFinal(found, 10, false);
    expect(final).toEqual(poolFinal([...found].reverse(), 10, false));
    expect(final).toMatchObject({
      score: 7, pct: 70, stars: 2, longest: 'sandy', members: ['a', 'b'], by: { a: { count: 1, pts: 4 }, b: { count: 2, pts: 3 } },
      words: [['sandy', 0], ['tide', 1], ['and', 1]],
    });
    expect(coopScore(found)).toBe(7);
  });
  it('copes with one swimmer and with none', () => {
    expect(poolFinal([f('tide', 'z', 2)], 10, false)).toMatchObject({ members: ['z'], words: [['tide', 0]], stars: 0 });
    expect(poolFinal([], 10, false)).toMatchObject({ members: [], score: 0, longest: '' });
  });
});
