import { describe, expect, it } from 'vitest';
import type { Doc } from '@/core/sdk';
import { ROBIN, SAM } from './logic/fixtures';
import { castNumber, tallyOf } from './store';
import type { GameDoc, GameFinal, Style } from './types';

const final = (sam: number, robin: number, matches: number, over: Partial<GameFinal> = {}): GameFinal => ({
  totals: { [SAM]: sam, [ROBIN]: robin }, byRound: [], matches, sweeps: [], reallys: { [SAM]: 1, [ROBIN]: 2 }, appeals: { [SAM]: 0, [ROBIN]: 1 }, winner: null, ...over,
});
const done = (id: string, doneAt: number, style: Style = 'clash', f = final(1, 2, 3)) =>
  ({ id, data: { style, status: 'done', final: f, doneAt } }) as Doc<GameDoc>;

describe('finished casts', () => {
  it('numbers them by when they finished, then id, whatever order they are weighed in', () => {
    const casts = [done('c', 30), done('b', 20), done('a', 20)];
    expect(['a', 'b', 'c'].map((id) => castNumber(casts, id))).toEqual([1, 2, 3]);
    expect(castNumber(casts, 'gone')).toBe(0);
  });
  it('adds up the tally per style and per partner', () => {
    const casts = [done('a', 1, 'clash', final(31, 28, 2)), done('b', 2, 'net', final(40, 44, 9, { sweeps: [2] })), done('c', 3, 'clash', final(12, 40, 1))];
    expect(tallyOf(casts, SAM)).toEqual({
      casts: 3, matches: 12, sweeps: 1, bestNet: 9, bestClash: 31, reallys: { [SAM]: 3, [ROBIN]: 6 }, appeals: { [SAM]: 0, [ROBIN]: 3 },
    });
    expect(tallyOf([], SAM)).toMatchObject({ casts: 0, bestNet: null, bestClash: null });
  });
});
