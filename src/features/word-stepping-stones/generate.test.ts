import { describe, expect, it } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { isLadderStep } from '@/kits/word-puzzle-kit';
import { FALLBACKS } from './data/fallbacks';
import { IDEAS } from './data/ideas';
import { canSend, checkPair, crossingFromPair, makeCrossing, tidyRoute } from './generate';
import type { Ladders } from './generate';
import { GEN_ATTEMPTS } from './rules';

const dict = loadTestDictionary();
type Made = ReturnType<Ladders['generate']>;
const good: Made = { start: 'wave', target: 'sand', par: 3, commonPath: ['wave', 'save', 'sane', 'sand'] };
function stub(answer: (distance: number, call: number) => Made): { kit: Ladders; asked: number[] } {
  const asked: number[] = [];
  return {
    asked,
    kit: {
      generate: (_d, _n, { distance }) => {
        asked.push(distance);
        return answer(distance, asked.length);
      },
      check: () => ({ solvable: true, par: 3 }),
    },
  };
}

describe('makeCrossing', () => {
  it('takes a good ladder and drops the start from its route', () => {
    const { kit, asked } = stub(() => good);
    expect(makeCrossing(dict, 1, { len: 4, tier: 'short' }, kit)).toMatchObject({ start: 'wave', target: 'sand', par: 3, route: ['save', 'sane', 'sand'], tier: 'short' });
    expect(asked).toEqual([3]);
  });
  it('turns down a cheap par, related banks, a wrong length and recent banks', () => {
    const bad: Made[] = [
      { ...good, par: 1 },
      { start: 'hike', target: 'hiked', par: 3, commonPath: ['hike', 'a', 'b', 'hiked'] },
      { ...good, commonPath: ['wave', 'save', 'sand'] },
      { start: 'cake', target: 'tart', par: 3, commonPath: ['cake', 'care', 'cart', 'tart'] },
    ];
    const { kit, asked } = stub((_d, call) => bad[call - 1] ?? good);
    expect(makeCrossing(dict, 1, { len: 4, tier: 'short', avoid: new Set(['tart']) }, kit).start).toBe('wave');
    expect(asked).toHaveLength(5);
  });
  it('steps the distance down, survives a throwing kit and falls back', () => {
    const { kit, asked } = stub(() => {
      throw new Error('exhausted');
    });
    const x = makeCrossing(dict, 7, { len: 5, tier: 'long' }, kit);
    expect(asked).toHaveLength(GEN_ATTEMPTS * (asked[0] - 2));
    expect(asked[asked.length - 1]).toBe(3);
    expect(FALLBACKS[5].some((f) => f.start === x.start && f.target === x.target)).toBe(true);
    expect(x.par).toBe(3);
  });
  it('tidies a route', () => {
    expect(tidyRoute('wave', 'sand', ['wave', 'save', 'sane'])).toEqual(['save', 'sane', 'sand']);
    expect(tidyRoute('wave', 'sand', ['save', 'sane', 'sand'])).toEqual(['save', 'sane', 'sand']);
  });
  it('makes real crossings of every kind, the same every time', () => {
    for (const len of [4, 5] as const) {
      for (const tier of ['short', 'middle', 'long'] as const) {
        for (let seed = 1; seed <= 3; seed++) {
          const x = makeCrossing(dict, seed, { len, tier });
          expect(makeCrossing(dict, seed, { len, tier })).toEqual(x);
          expect(x.par).toBeLessThanOrEqual(x.route.length);
          [x.start, ...x.route].forEach((w, i, all) => i > 0 && expect(isLadderStep(all[i - 1], w)).toBe(true));
          const want = tier === 'short' ? [3] : tier === 'middle' ? [4, 5] : [6, 7];
          expect(want).toContain(x.route.length);
        }
      }
    }
  }, 60_000);
});

describe('authored content', () => {
  it('has twelve and six fallbacks of common words, each link one letter', () => {
    expect([FALLBACKS[4].length, FALLBACKS[5].length]).toEqual([12, 6]);
    for (const len of [4, 5] as const) {
      for (const { start, target, route } of FALLBACKS[len]) {
        const all = [start, ...route];
        expect(all.filter((w) => w.length !== len || !dict.isCommon(w))).toEqual([]);
        expect(all.slice(1).filter((w, i) => !isLadderStep(all[i], w))).toEqual([]);
        expect(route[route.length - 1]).toBe(target);
      }
    }
  });
  it('has 28 and 12 different ideas, all crossable with par 2 to 7', () => {
    expect([4, 5].map((n) => IDEAS.filter(([a]) => a.length === n).length)).toEqual([28, 12]);
    expect(new Set(IDEAS.map((p) => p.join())).size).toBe(40);
    expect(IDEAS.filter(([a, b]) => checkPair(dict, a, b, a.length as 4 | 5).kind !== 'ok')).toEqual([]);
  });
});

it('judges a written pair', () => {
  const check = (a: string, b: string, len: 4 | 5 = 4) => checkPair(dict, a, b, len);
  expect(check('wav', 'sand')).toEqual({ kind: 'incomplete' });
  expect(check('zzxq', 'sand')).toEqual({ kind: 'unknown', word: 'zzxq' });
  expect(check('sand', 'sand')).toEqual({ kind: 'same' });
  expect(check('wake', 'cake')).toEqual({ kind: 'one-hop' });
  expect(check('grape', 'juice', 5)).toEqual({ kind: 'no-way' });
  expect(check('wave', 'sand')).toEqual({ kind: 'ok', par: 3 });
  expect(check('beach', 'shell', 5)).toEqual({ kind: 'long', par: 8 });
  expect(check('dance', 'floor', 5)).toEqual({ kind: 'too-far', par: 11 });
  expect([canSend(check('wave', 'sand')), canSend(check('dance', 'floor', 5))]).toEqual([true, false]);
  expect(crossingFromPair(dict, 'wave', 'sand')).toMatchObject({ par: 3, len: 4, tier: 'custom', route: [] });
  expect(crossingFromPair(dict, 'grape', 'juice')).toBeNull();
});
