import { describe, expect, it } from 'vitest';
import { CATS, step } from '../testing/fixtures';
import {
  driverDue, duelReduce, isWashed, makeOffer, needsTideBreaker, newDuelRoom, partnerOverdue, pickerFor, roomClosed, tierOfRound,
  timeoutAnswer, type DuelAction,
} from './duel';
import { summaryOfRoom } from './score';
import type { DuelRoom, LiveAnswer } from './types';
import type { Pace } from '../config';

const lobby = (pace: Pace = 'brisk'): DuelRoom => newDuelRoom({ seats: ['a', 'b'], createdBy: 'a', at: 1_000, pace, seed: 'duel-1' });
const offer = makeOffer('duel-1', 1, CATS, CATS, {});
const start: DuelAction = { t: 'start', at: 2_000, startAt: 5_000, offer };
const pick = (s: DuelRoom, id = `q${s.roundNo}`): DuelRoom =>
  duelReduce(s, { t: 'pick', at: 6_000, roundNo: s.roundNo, cat: s.offer![0]!, item: step(id), openAt: 8_000 });
const right: LiveAnswer = { pick: 0, ms: 20_000 };
const miss: LiveAnswer = { pick: 1, ms: 20_000 };
const commit = (s: DuelRoom, x: LiveAnswer, y: LiveAnswer, more: object = { offer }): DuelRoom =>
  duelReduce(s, { t: 'commit', at: 9_000, roundNo: s.roundNo, itemId: s.item!.id, answers: [x, y], ...more });
const tb = { item: step('tb', 2, 0, { value: 100 }), openAt: 20_000 };
/** Six rounds where nobody scores, then round 7 open. */
function toSeven(pace: Pace = 'brisk'): DuelRoom {
  let s = duelReduce(lobby(pace), start);
  for (let r = 1; r <= 6; r++) s = commit(pick(s), miss, miss);
  return pick(s);
}

describe('picker and tiles', () => {
  it('alternates, and gives round 7 to whoever is behind', () => {
    const first = pickerFor('x', 1, [0, 0]);
    expect([2, 3, 4, 5, 6].map((r) => pickerFor('x', r, [500, 0]))).toEqual([1 - first, first, 1 - first, first, 1 - first]);
    expect(pickerFor('x', 7, [500, 300])).toBe(1);
    expect(pickerFor('x', 7, [300, 500])).toBe(0);
    expect(pickerFor('x', 7, [300, 300])).toBe(first);
  });
  it('offers three different fresh categories, the same on both phones', () => {
    for (let r = 1; r <= 7; r++) {
      const tiles = makeOffer('s', r, CATS, CATS, { nature: 1 });
      expect(new Set(tiles).size).toBe(3);
      expect(tiles).toEqual(makeOffer('s', r, [...CATS].reverse(), CATS, { nature: 1 }));
      expect(tiles).not.toContain('nature');
    }
  });
  it('fills up when few qualify, and skips one chosen twice', () => {
    const tiles = makeOffer('s', 1, ['music', 'food'], ['music', 'food', 'art', 'body', 'games', 'words'], { food: 2 });
    expect(tiles[0]).toBe('music');
    expect(tiles).toHaveLength(3);
    expect(tiles).not.toContain('food');
  });
  it('knows the tier of every round', () => expect([1, 2, 3, 4, 5, 6, 7, 8].map(tierOfRound)).toEqual([1, 1, 2, 2, 2, 3, 2, 'n']));
});

describe('duelReduce', () => {
  it('starts once', () => {
    const s = duelReduce(lobby(), start);
    expect(s).toMatchObject({ phase: 'pick', roundNo: 1, startAt: 5_000, pickBy: 20_000, offer });
    expect(duelReduce(s, start)).toBe(s);
  });
  it('has no pick limit without a clock', () => expect(duelReduce(lobby('untimed'), start)).not.toHaveProperty('pickBy'));
  it('ignores a pick for another round or phase', () => {
    const s = duelReduce(lobby(), start);
    expect(duelReduce(s, { t: 'pick', at: 1, roundNo: 2, cat: 'art', item: step('x'), openAt: 1 })).toBe(s);
    const open = pick(s);
    expect(open).toMatchObject({ phase: 'question', item: { id: 'q1' }, chosen: { [offer[0]!]: 1 } });
    expect(pick(open, 'second')).toBe(open);
  });
  it('commits a round once and moves on', () => {
    const open = pick(duelReduce(lobby(), start));
    const next = commit(open, { pick: 0, ms: 0 }, miss);
    expect(next).toMatchObject({ phase: 'pick', roundNo: 2, scores: [150, 0], voids: 0 });
    expect(next.log).toHaveLength(1);
    expect(next).not.toHaveProperty('item');
    expect(duelReduce(next, { t: 'commit', at: 1, roundNo: 1, itemId: 'q1', answers: [right, right], offer })).toBe(next);
    expect(commit(open, right, miss, {})).toBe(open);
  });
  it('finishes on points after round 7, which counts double', () => {
    const end = commit(toSeven(), right, miss, {});
    expect(end).toMatchObject({ phase: 'done', scores: [200, 0], winner: 0, decidedBy: 'points' });
    expect(summaryOfRoom(end)!.rows).toHaveLength(7);
    expect(duelReduce(end, { t: 'close', at: 1 })).toBe(end);
  });
  it('asks a tide-breaker when level, and waits until one has been drawn', () => {
    const seven = toSeven();
    expect(needsTideBreaker(seven, [right, right])).toBe(true);
    expect(needsTideBreaker(seven, [right, miss])).toBe(false);
    expect(commit(seven, right, right, {})).toBe(seven);
    const eight = commit(seven, right, right, { tb });
    expect(eight).toMatchObject({ phase: 'question', roundNo: 8, scores: [200, 200] });
    const end = commit(eight, { n: 90, ms: 10 }, { n: 110, ms: 5 }, {});
    expect(end).toMatchObject({ phase: 'done', winner: 1, decidedBy: 'tiebreak', scores: [200, 200] });
    expect(summaryOfRoom(end)!.tb).toEqual({ value: 100, x: 90, y: 110 });
  });
  it('without a clock equal distances stay level', () => {
    const eight = commit(toSeven('untimed'), right, right, { tb });
    expect(commit(eight, { n: 90, ms: 10 }, { n: 110, ms: 5 }, {})).toMatchObject({ winner: 'draw', decidedBy: 'level' });
  });
  it('washes a round out at most twice, then a missing answer scores nothing', () => {
    const late: LiveAnswer = { pick: null, ms: 20_000, late: true };
    let s = pick(duelReduce(lobby(), start));
    for (const n of [1, 2]) {
      expect(isWashed(s, [right, late])).toBe(true);
      expect(commit(s, right, late)).toBe(s);
      s = duelReduce(s, { t: 'replace', at: 9_000, roundNo: 1, itemId: s.item!.id, item: step(`r${n}`), openAt: 11_000 });
      expect(s).toMatchObject({ voids: n, item: { id: `r${n}` }, roundNo: 1 });
    }
    expect(duelReduce(s, { t: 'replace', at: 9_000, roundNo: 1, itemId: s.item!.id, item: step('r3'), openAt: 1 })).toBe(s);
    expect(isWashed(s, [right, late])).toBe(false);
    expect(commit(s, right, late)).toMatchObject({ roundNo: 2, scores: [100, 0] });
  });
  it('a replacement for a question already replaced changes nothing', () => {
    const s = pick(duelReduce(lobby(), start));
    expect(duelReduce(s, { t: 'replace', at: 1, roundNo: 1, itemId: 'gone', item: step('x'), openAt: 1 })).toBe(s);
  });
  it('closes for good', () => {
    const s = duelReduce(duelReduce(lobby(), start), { t: 'close', at: 3_000 });
    expect(s.phase).toBe('closed');
    expect(pick(s)).toBe(s);
    expect(summaryOfRoom(s)).toBeNull();
  });
});

describe('clocks', () => {
  const open = pick(duelReduce(lobby(), start));
  it('submits nothing early, a blank on time, and says when it is late', () => {
    expect(timeoutAnswer(open, 27_999)).toBeNull();
    expect(timeoutAnswer(open, 28_000)).toEqual({ pick: null, ms: 20_000 });
    expect(timeoutAnswer(open, 43_001)).toEqual({ pick: null, ms: 20_000, late: true });
    expect(timeoutAnswer({ ...open, pace: 'untimed' }, 9e9)).toBeNull();
  });
  it('pauses three seconds after the time ran out', () => {
    expect(partnerOverdue(open, 31_000, false)).toBe(false);
    expect(partnerOverdue(open, 31_001, false)).toBe(true);
    expect(partnerOverdue(open, 31_001, true)).toBe(false);
  });
  it('empties a room after half an hour', () => {
    expect(roomClosed(open, 6_000 + 30 * 60_000)).toBe(false);
    expect(roomClosed(open, 6_001 + 30 * 60_000)).toBe(true);
  });
  it('lets seat 0 drive first', () => expect([driverDue(10, 0), driverDue(10, 1)]).toEqual([10, 3_010]));
});
