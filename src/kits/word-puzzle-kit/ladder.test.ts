import { describe, expect, it } from 'vitest';
import { checkLadder, generateLadder, isLadderStep, ladderDistances, ladderHint, ladderWarmth } from './ladder';
import { forgeRng } from './stream';
import { FIXTURE_COMMON, FIXTURE_OTHER } from './testing/fixtureWords';
import { fixtureDictionary, smallDictionary } from './testing/fixture';

const dict = fixtureDictionary();
const allowed = [...FIXTURE_COMMON, ...FIXTURE_OTHER];

/** Slow and obvious breadth-first search, sharing no code with the kit. */
function bruteDistance(start: string, target: string): number | null {
  const words = new Set([...allowed.filter((w) => w.length === start.length), target]);
  let frontier = [start];
  words.delete(start);
  for (let step = 0; frontier.length; step++) {
    if (frontier.includes(target)) return step;
    const next: string[] = [];
    for (const word of words) {
      if (frontier.some((f) => [...f].filter((c, i) => c !== word[i]).length === 1)) next.push(word);
    }
    next.forEach((w) => words.delete(w));
    frontier = next;
  }
  return null;
}

describe('checkLadder', () => {
  it.each([
    ['sand', 'beam', 4], ['tide', 'rope', 3], ['kelp', 'gold', 4],
    ['wave', 'code', 3], ['moon', 'leaf', 4], ['shore', 'whale', 3],
  ])('%s to %s takes %i steps', (start, target, par) => {
    const check = checkLadder(dict, start, target);
    expect(check).toMatchObject({ solvable: true, par });
    if (!check.solvable) return;
    expect(check.path).toHaveLength(par + 1);
    expect(check.path[0]).toBe(start);
    expect(check.path[par]).toBe(target);
    for (let i = 1; i <= par; i++) expect(isLadderStep(check.path[i - 1], check.path[i])).toBe(true);
  });
  it('gives each reason', () => {
    expect(checkLadder(dict, 'tide', 'shore')).toEqual({ solvable: false, par: null, reason: 'length-mismatch' });
    expect(checkLadder(dict, 'tide', 'tide')).toEqual({ solvable: false, par: null, reason: 'same-word' });
    expect(checkLadder(dict, 'tide', 'xyzq')).toEqual({ solvable: false, par: null, reason: 'not-connected' });
  });
  it('accepts ends that are in no dictionary, but only base words in between', () => {
    expect(checkLadder(dict, 'yide', 'tidy')).toMatchObject({ solvable: true, par: 2, path: ['yide', 'tide', 'tidy'] });
    expect(checkLadder(dict, 'zqxa', 'zqxb')).toMatchObject({ solvable: true, par: 1, path: ['zqxa', 'zqxb'] });
  });
  it('never routes through a denied word', () => {
    const tiny = smallDictionary({ words: ['rope', 'nope', 'note'], denied: ['nope'] });
    expect(checkLadder(tiny, 'rope', 'note')).toMatchObject({ solvable: false, reason: 'not-connected' });
    expect(checkLadder(tiny, 'nope', 'note')).toMatchObject({ solvable: true, par: 1 });
  });
});

describe('generateLadder', () => {
  it.each([[4, 2], [4, 3], [4, 4], [4, 6], [5, 3]] as const)('length %i, distance %i', (length, distance) => {
    for (let seed = 0; seed < 40; seed++) {
      const ladder = generateLadder(dict, forgeRng(seed), { length, distance });
      const { start, target, par, commonPath } = ladder;
      expect(commonPath[0]).toBe(start);
      expect(commonPath[commonPath.length - 1]).toBe(target);
      for (let i = 1; i < commonPath.length; i++) expect(isLadderStep(commonPath[i - 1], commonPath[i])).toBe(true);
      expect(commonPath.every((w) => dict.isCommon(w))).toBe(true);
      expect(par).toBe(bruteDistance(start, target));
      if (!ladder.relaxed) {
        expect(commonPath).toHaveLength(distance + 1);
        expect(par).toBeGreaterThanOrEqual(Math.max(2, distance - 1));
      }
    }
  }, 60_000);
  it('comes back shorter and relaxed when the graph is too small', () => {
    const tiny = smallDictionary({ words: [], common: ['cold', 'cord', 'card', 'bold', 'gold', 'ward', 'hard', 'ford'] });
    const ladder = generateLadder(tiny, forgeRng(1), { length: 4, distance: 8 });
    expect(ladder.relaxed).toBe(true);
    expect(ladder.par).toBeGreaterThanOrEqual(2);
  });
  it('throws for nonsense and for a graph with nothing in it', () => {
    expect(() => generateLadder(dict, forgeRng(1), { length: 4, distance: 9 })).toThrow(RangeError);
    expect(() => generateLadder(dict, forgeRng(1), { length: 6 as 5, distance: 3 })).toThrow(RangeError);
    expect(() => generateLadder(smallDictionary({ words: [], common: ['moss', 'tide'] }), forgeRng(1), { length: 4, distance: 3 }))
      .toThrow(/neighbours/);
  });
});

describe('hints and warmth', () => {
  const target = 'gold';
  const distances = ladderDistances(dict, target);

  it('always steps one closer, all the way home', () => {
    expect(distances.get(target)).toBe(0);
    for (const [word, left] of distances) {
      if (left === 0) continue;
      const hint = ladderHint(dict, distances, word)!;
      expect(isLadderStep(word, hint)).toBe(true);
      expect(distances.get(hint)).toBe(left - 1);
      expect(ladderWarmth(dict, distances, word, hint)).toBe('warmer');
      expect(ladderWarmth(dict, distances, hint, word)).toBe('colder');
    }
    expect(ladderHint(dict, distances, target)).toBeNull();
  });
  it('prefers an everyday word', () => {
    const tiny = smallDictionary({ words: ['bild', 'aold'], common: ['bold', 'gold', 'mild', 'mold'] });
    const near = ladderDistances(tiny, 'gold');
    expect(ladderHint(tiny, near, 'mild')).toBe('mold');
    expect(ladderHint(tiny, near, 'bild')).toBe('bold');
  });
  it('settles for a familiar word before an obscure one', () => {
    const tiny = smallDictionary({ words: ['bave'], common: ['bade', 'cave'], familiar: ['cade'] });
    expect(ladderHint(tiny, ladderDistances(tiny, 'cave'), 'bade')).toBe('cade');
  });
  it('and for any plain word before a form of a denied one', () => {
    const tiny = smallDictionary({ words: ['bags', 'zogs', 'zags'], common: ['bogs'], denied: ['bag'] });
    expect(ladderHint(tiny, ladderDistances(tiny, 'bogs'), 'zags')).toBe('zogs');
  });
  it('helps from a rung no dictionary lists', () => {
    expect(distances.has('hild')).toBe(false);
    const hint = ladderHint(dict, distances, 'hild')!;
    expect(hint).toBe('hold');
    expect(ladderWarmth(dict, distances, 'hild', 'hold')).toBe('warmer');
    expect(ladderWarmth(dict, distances, 'hold', 'cold')).toBe('same');
  });
  it('reaches a target no dictionary lists', () => {
    const near = ladderDistances(dict, 'zold');
    expect(ladderHint(dict, near, 'zoid')).toBe('zold');
    expect(ladderHint(dict, near, 'gold')).toBe('zold');
  });
  it('says lost when there is no way', () => {
    expect(ladderWarmth(dict, distances, 'hold', 'qqqq')).toBe('lost');
    expect(ladderHint(dict, distances, 'qqqq')).toBeNull();
    expect(ladderHint(dict, distances, 'shore')).toBeNull();
  });
});

it('isLadderStep wants one changed letter at the same length', () => {
  expect(isLadderStep('cold', 'cord')).toBe(true);
  expect(isLadderStep('cold', 'cold')).toBe(false);
  expect(isLadderStep('cold', 'colds')).toBe(false);
  expect(isLadderStep('cold', 'card')).toBe(false);
});
