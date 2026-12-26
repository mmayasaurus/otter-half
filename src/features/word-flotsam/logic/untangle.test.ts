import { describe, expect, it } from 'vitest';
import { checkWord, sharesStem } from '@/kits/word-kit';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { UNTANGLE_LENGTHS } from '../config';
import { FIXTURE_KNOTS } from './fixtures';
import {
  buildUntangleEntry, compareUntangle, isUntangled, knotIndex, makeKnots, makeUntangle, maySkip, readKnots, skipKnot, solveKnot, startKnots, stopwatch, summariseUntangle, untangleTotal,
} from './untangle';

const dict = loadTestDictionary();

describe('the ten', () => {
  it('come in order, with no word and no family twice, and spell nothing', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { scrambles, words, name } = makeKnots(dict, seed * 104_729);
      expect(scrambles.map((s) => s.length)).toEqual([...UNTANGLE_LENGTHS]);
      expect(new Set(words).size).toBe(10);
      words.forEach((w, i) => words.slice(0, i).forEach((v) => expect(sharesStem(w, v), `${w}/${v}`).toBe(false)));
      scrambles.forEach((s, i) => {
        expect(dict.has(s)).toBe(false);
        expect([...s].sort()).toEqual([...words[i]].sort());
        expect(dict.anagrams(s, 'common')).toContain(words[i]);
      });
      expect(name).toMatch(/^\S+ \S+$/);
    }
  });
  it('are stored without their answers', () => {
    expect(Object.keys(makeUntangle(dict, 3)).sort()).toEqual(['name', 'scrambles']);
    expect(makeUntangle(dict, 3)).toEqual(makeUntangle(dict, 3));
  });
  it('take any word that uses every letter', () => {
    for (const [knot, answer] of FIXTURE_KNOTS) {
      const n = knot.length;
      expect(checkWord(dict, answer, { minLength: n, maxLength: n, multiset: knot }).ok, answer).toBe(true);
      expect(dict.has(knot), knot).toBe(false);
    }
    expect(checkWord(dict, 'tried', { minLength: 5, maxLength: 5, multiset: 'drite' }).ok).toBe(true);
    expect(checkWord(dict, 'halos', { minLength: 5, maxLength: 5, multiset: 'lhsoa' }).ok).toBe(true);
    expect(checkWord(dict, 'tides', { minLength: 5, maxLength: 5, multiset: 'drite' }).ok).toBe(false);
  });
});

describe('the clock', () => {
  it('times each knot from the moment it appears', () => {
    let k = solveKnot(startKnots(1000), 'tired', 4200);
    expect(k).toEqual({ times: [3200], answers: ['tired'], since: 4200 });
    expect(maySkip(k, 9199)).toBe(false);
    expect(skipKnot(k, 9199)).toBe(k);
    k = skipKnot(k, 9200);
    expect(k).toEqual({ times: [3200, null], answers: ['tired', null], since: 9200 });
    expect([knotIndex(k), isUntangled(k), isUntangled(k, 2)]).toEqual([2, false, true]);
    expect(readKnots(JSON.parse(JSON.stringify(k)))).toEqual(k);
    expect(readKnots({ times: [1], answers: [] })).toBeNull();
  });
  it('adds twenty seconds per skip and stops at five minutes', () => {
    expect(untangleTotal(61_000, 0)).toBe(61_000);
    expect(untangleTotal(61_000, 2)).toBe(101_000);
    expect(untangleTotal(400_000, 1)).toBe(320_000);
  });
  it('counts whatever is still knotted at the ceiling as skipped', () => {
    const k = solveKnot(startKnots(0), 'tired', 4000);
    const e = buildUntangleEntry(k, { startedAt: 0, endedAt: 300_000, endedBy: 'ceiling' });
    expect(e).toMatchObject({ skips: 9, elapsedMs: 300_000, totalMs: 480_000 });
    expect(e.times).toHaveLength(10);
    expect(e.answers).toHaveLength(10);
  });
  it('compares to a tenth of a second', () => {
    expect(compareUntangle(61_010, 61_040)).toBe('draw');
    expect(compareUntangle(61_000, 61_100)).toBe('win');
    expect(compareUntangle(61_100, 61_000)).toBe('loss');
    const entry = (totalMs: number) => ({ ...buildUntangleEntry(startKnots(0), { startedAt: 0, endedAt: 0, endedBy: 'done' }, 0), totalMs });
    const a = { id: 'a', entry: entry(50_000) };
    const b = { id: 'b', entry: entry(60_000) };
    expect(summariseUntangle(a, b)).toEqual(summariseUntangle(b, a));
    expect(summariseUntangle(a, b).winner).toBe('a');
  });
  it('reads as minutes, seconds and tenths', () => {
    expect([stopwatch(0), stopwatch(9_960), stopwatch(64_213), stopwatch(300_000)]).toEqual(['0:00.0', '0:10.0', '1:04.2', '5:00.0']);
  });
});
