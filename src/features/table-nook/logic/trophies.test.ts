import { describe, expect, it } from 'vitest';
import type { ResultRecord } from '@/kits/table-core-kit';
import { DAY_MS } from '../config';
import { A, B, CATALOG, PAIR, T0, drawn, result, wonBy } from './fixtures';
import { foldTrophy, newsworthy } from './trophies';

const play = (line: string): ResultRecord[] => line.split(' ').map((x) => (x === 'D' ? drawn() : wonBy(x === 'A' ? A : B)));
const crown = (results: ResultRecord[]): ReturnType<typeof foldTrophy> => foldTrophy('board', results, CATALOG, PAIR);

describe('travelling trophies', () => {
  it.each([
    ['A', null, 0, [1, 0], 0],
    ['A B A', A, 0, [0, 0], 1],
    ['A A B B', B, 0, [0, 0], 2],
    ['A A A B A', A, 1, [0, 0], 1],
    ['A D D A', A, 0, [0, 0], 1],
    // The spec's table prints this row's answer beside 'A A B A B B'. By its own rules (first to two) that line goes to B,
    // see the next one and the README; the printed answer belongs to this order.
    ['A A B A A B', A, 1, [0, 1], 1],
    ['A A B A B B', B, 0, [0, 1], 2],
  ])('%s', (line, holder, defences, [a, b], handovers) => {
    const t = crown(play(line));
    expect(t).toMatchObject({ holder, defences, challenge: { [A]: a, [B]: b } });
    expect(t.history).toHaveLength(handovers);
  });

  it('writes down each hand-over with the score of its series', () => {
    const results = play('A B A B B');
    const t = crown(results);
    expect(t.history).toEqual([
      { to: A, from: null, at: results[2]!.finishedAt, matchId: results[2]!.matchId, score: [2, 1] },
      { to: B, from: A, at: results[4]!.finishedAt, matchId: results[4]!.matchId, score: [2, 0] },
    ]);
    expect(t.since).toBe(results[4]!.finishedAt);
  });

  it('a short match moves nothing', () => {
    expect(crown([wonBy(A), wonBy(A, { rewarded: false, called: true })])).toMatchObject({ holder: null, challenge: { [A]: 1, [B]: 0 } });
  });

  it('each family has its own', () => {
    const results = [wonBy(A), wonBy(A, { game: 'table-yacht' }), wonBy(A, { game: 'table-chess' })];
    expect(crown(results).holder).toBe(A);
    expect(foldTrophy('dice', results, CATALOG, PAIR)).toMatchObject({ holder: null, challenge: { [A]: 1, [B]: 0 } });
  });

  it('ignores team games, one-minute duels and strangers; keeps head starts', () => {
    expect(crown([wonBy(A), result({ mode: 'team', seats: [A, 'tide'] })]).holder).toBeNull();
    expect(foldTrophy('dice', [wonBy(A, { game: 'table-deciders' }), wonBy(A, { game: 'table-deciders' })], CATALOG, PAIR).challenge[A]).toBe(0);
    expect(crown([wonBy(A), wonBy(A, { headStart: { forSeat: 0, optionId: 'x' } })]).holder).toBe(A);
    expect(crown([result({ seats: ['x', B] }), result({ seats: ['x', B] })]).holder).toBeNull();
    expect(crown([wonBy(A, { game: 'table-gone' }), wonBy(A, { game: 'table-gone' })]).holder).toBeNull();
  });

  it('gives the same answer for results of the same moment, in any order', () => {
    const same = ['x1', 'x2', 'x3', 'x4'].map((matchId, i) => wonBy(i % 3 ? B : A, { matchId, finishedAt: T0 }));
    expect(crown(same)).toEqual(crown([...same].reverse()));
  });

  it('only fresh hand-overs are news', () => {
    const t = crown(play('A A B B'));
    expect(newsworthy(t, t.history[1]!.at + DAY_MS)).toHaveLength(2);
    expect(newsworthy(t, t.history[1]!.at + 8 * DAY_MS)).toHaveLength(0);
  });
});
