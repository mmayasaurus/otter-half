import { describe, expect, it } from 'vitest';
import { loadTestDictionary, makeTestDictionary } from '@/kits/word-kit/testing';
import { isExpected, solveRack } from '@/kits/word-puzzle-kit';
import { FIXTURE_A, FIXTURE_B } from './fixtures';
import { chartFor, isCatch, isCleanSweep, makeRackPayload, namedCatch, pickIndexForLetter, rackName, RackError, solve, tideChart } from './rack';

const dict = loadTestDictionary();

describe('fixtures', () => {
  it('say the truth about the real dictionary', () => {
    const a = solve(dict, FIXTURE_A.letters);
    for (const w of [...FIXTURE_A.sam, ...FIXTURE_A.robin]) expect(a.all, w).toContain(w);
    expect(namedCatch(a)).toBe(FIXTURE_A.catch);
    const b = solve(dict, FIXTURE_B.letters);
    for (const w of FIXTURE_B.catches) expect(b.fullLength).toContain(w);
    expect(namedCatch(b)).toBe('painter');
  });
});

describe('makeRackPayload', () => {
  it('gives the same rack for the same seed', () => {
    const one = makeRackPayload(dict, 4242);
    expect(makeRackPayload(dict, 4242)).toEqual(one);
    // Golden: a change here means both phones may see different letters. Raise GEN_VERSION in the kit first.
    expect(one).toMatchObject({ letters: [...'efaigrf'], byLength: { 4: 12, 5: 3, 6: 1, 7: 1 }, catchCount: 2, name: 'Tangled Basket' });
  });
  it('spells nothing at the start, holds a whole everyday word, and counts honestly', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const p = makeRackPayload(dict, seed * 7919);
      expect(p.letters).toHaveLength(7);
      expect(dict.has(p.letters.join(''))).toBe(false);
      const fresh = solveRack(dict, { gen: 0, letters: p.letters, stats: { common: 0, all: 0 } }, 3);
      expect(namedCatch(fresh)).not.toBeNull();
      expect(p.commonCount).toBe(fresh.common.length);
      expect(p.maxCommonScore).toBe(fresh.maxCommonScore);
      expect(p.catchCount).toBe(fresh.fullLength.length);
      expect(Object.values(p.byLength).reduce((a, b) => a + b, 0)).toBe(fresh.common.length);
      expect(p.byLength['7']).toBeGreaterThanOrEqual(1);
      expect(p.byLength['3']).toBeUndefined();
    }
  });
  it('tries again when a rack has no whole everyday word, and gives up in the end', () => {
    let calls = 0;
    const p = makeRackPayload(dict, 1, 90, () => ({ letters: ++calls < 3 ? [...'zzzzzzz'] : [...FIXTURE_A.letters] }));
    expect(calls).toBe(3);
    expect([...p.letters].sort()).toEqual([...FIXTURE_A.letters].sort());
    expect(() => makeRackPayload(dict, 1, 90, () => ({ letters: [...'zzzzzzz'] }))).toThrow(RackError);
  });
  it('carries another clock for a Solo run', () => {
    expect(makeRackPayload(dict, 9, 60).seconds).toBe(60);
  });
});

describe('pickIndexForLetter', () => {
  it('takes each copy in turn, left to right', () => {
    const order = FIXTURE_A.letters;
    expect(pickIndexForLetter(order, [], 'n')).toBe(2);
    expect(pickIndexForLetter(order, [2], 'n')).toBe(6);
    expect(pickIndexForLetter(order, [2, 6], 'n')).toBe(-1);
    expect(pickIndexForLetter(order, [], 'x')).toBe(-1);
  });
});

describe('tide chart', () => {
  it('counts everyday words only, and never more than there are', () => {
    const chart = tideChart({ 4: 2, 5: 1 }, ['rent', 'neat', 'late', 'tan', 'learn', 'xxxxx'], (w) => w !== 'xxxxx');
    expect(chart).toEqual([{ length: 4, total: 2, found: 2 }, { length: 5, total: 1, found: 1 }]);
    expect(isCleanSweep(chart)).toBe(true);
    expect(isCleanSweep([])).toBe(false);
    expect(isCleanSweep([{ length: 4, total: 2, found: 1 }])).toBe(false);
  });
  it('counts a familiar word that is on no answer list', () => {
    const small = makeTestDictionary({ words: ['tide', 'went', 'tied', 'dite'], common: ['tide'], familiar: ['went', 'tied'] });
    expect(small.isCommon('went')).toBe(false);
    expect(isExpected(small, 'went')).toBe(true);
    expect(chartFor(small, { byLength: { 4: 3 } }, ['went', 'dite'])).toEqual([{ length: 4, total: 3, found: 1 }]);
  });
  it('is full once every common word is found', () => {
    const p = makeRackPayload(dict, 77);
    expect(isCleanSweep(chartFor(dict, p, solve(dict, p.letters).common))).toBe(true);
  });
});

describe('names', () => {
  it('are steady and mention neither money nor home', () => {
    expect(rackName(5)).toBe(rackName(5));
    const all = Array.from({ length: 400 }, (_, i) => rackName(i)).join(' ');
    expect(all).not.toMatch(/shell|pearl|coin|gold|cove|wreck|bone/i);
    expect(isCatch('lantern') && !isCatch('learn')).toBe(true);
  });
});
