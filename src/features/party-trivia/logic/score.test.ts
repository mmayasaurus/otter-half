import { describe, expect, it } from 'vitest';
import { step } from '../testing/fixtures';
import { livePoints, pickFollowUp, scoreDaily, scoreDuelLeg, seatsOf, tieBreak } from './score';
import type { Row, StepItem, TriviaAnswer } from './types';

const seats: [string, string] = ['a', 'b'];
const steps = Array.from({ length: 6 }, (_, i) => step(`q${i}`));
const answers = (picks: (number | null)[], from: StepItem[] = steps): TriviaAnswer[] =>
  picks.map((pick, i) => (pick === null ? { id: from[i]!.id, pass: true } : { id: from[i]!.id, pick: pick as 0 }));

it('seats are the same from either side', () => {
  expect(seatsOf('z', 'b')).toEqual(['b', 'z']);
  expect(seatsOf('b', 'z')).toEqual(['b', 'z']);
});

describe('scoreDaily', () => {
  it('splits the six into both, only one, and neither', () => {
    const sum = scoreDaily(seats, steps, answers([0, 0, 1, 1, 2, 0]), answers([0, 1, 0, 1, 3, 0]));
    expect(sum).toMatchObject({ known: 4, both: 2, onlyX: 1, onlyY: 1, neither: 2, twins: 3, each: [3, 3] });
    expect(sum.both + sum.onlyX + sum.onlyY + sum.neither).toBe(6);
  });
  it('an answer to another question, a pass or nothing counts as not knowing', () => {
    const mine = answers([0, 0, 0, null, 0, 0]);
    mine[0] = { id: 'other', pick: 0 };
    const sum = scoreDaily(seats, steps, mine, []);
    expect(sum.each).toEqual([4, 0]);
    expect(sum.rows[0]).toEqual({ id: 'q0', x: null, y: null });
    expect(sum.twins).toBe(0);
  });
});

describe('scoreDuelLeg', () => {
  const leg = [...Array.from({ length: 7 }, (_, i) => step(`r${i}`)), step('tb', 2, 0, { value: 100, unit: 'keys' })];
  const play = (picks: (number | null)[], n: number | null): TriviaAnswer[] =>
    [...answers(picks, leg), ...(n === null ? [] : [{ id: 'tb', n }])];
  it('pays 100 a question and 200 for the seventh', () => {
    const sum = scoreDuelLeg(seats, leg, play([0, 0, 0, 0, 0, 0, 0], 5), play([0, 1, 1, 1, 1, 1, 1], 100));
    expect(sum).toMatchObject({ scores: [800, 100], winner: 0, decidedBy: 'points' });
    expect(sum.rows[6]!.pts).toEqual([200, 0]);
    expect(sum.tb).toEqual({ value: 100, unit: 'keys', x: 5, y: 100 });
  });
  it('a round one of us sat out counts for neither', () => {
    const sum = scoreDuelLeg(seats, leg, play([0, null, 0, 0, 0, 0, 0], 5), play([0, 0, 0, 0, 0, 0, 0], 5));
    expect(sum.scores).toEqual([700, 700]);
    expect(sum.rows[1]).toMatchObject({ void: true, pts: [0, 0] });
  });
  const level = [0, 0, 0, 0, 0, 0, 0];
  it.each([
    [90, 120, 0, 'tiebreak'], [130, 95, 1, 'tiebreak'], [90, 110, 'draw', 'level'], [null, 9_000_000, 1, 'tiebreak'],
    [1, null, 0, 'tiebreak'], [null, null, 'draw', 'level'],
  ] as const)('level scores with guesses %s and %s', (x, y, winner, decidedBy) => {
    expect(scoreDuelLeg(seats, leg, play(level, x), play(level, y))).toMatchObject({ winner, decidedBy });
  });
});

describe('live points', () => {
  it.each([[0, 150], [10_000, 125], [20_000, 100], [99_000, 100], [-5, 150]])('%s ms is worth %s', (ms, points) => {
    expect(livePoints(true, ms, 20_000, 1)).toBe(points);
  });
  it('doubles round 7, has no speed bonus without a clock, and pays nothing for a miss', () => {
    expect(livePoints(true, 0, 20_000, 7)).toBe(300);
    expect(livePoints(true, 4_000, 0, 1)).toBe(100);
    expect(livePoints(false, 0, 20_000, 7)).toBe(0);
  });
  it('a live tide-breaker goes by distance, then by time', () => {
    expect(tieBreak(50, { n: 40, ms: 9 }, { n: 60, ms: 5 })).toEqual({ winner: 1, decidedBy: 'tiebreak' });
    expect(tieBreak(50, { n: 41, ms: 9 }, { n: 60, ms: 5 })).toEqual({ winner: 0, decidedBy: 'tiebreak' });
    expect(tieBreak(50, { n: 40, ms: 5 }, { n: 60, ms: 5 })).toEqual({ winner: 'draw', decidedBy: 'level' });
    expect(tieBreak(50, { n: null, ms: 1 }, { n: null, ms: 5 })).toEqual({ winner: 'draw', decidedBy: 'level' });
  });
});

describe('pickFollowUp', () => {
  const list = [step('a', 1), step('b', 3), step('c', 3), step('d', 2)];
  const rows = (...picks: [number | null, number | null][]): Row[] => picks.map(([x, y], i) => ({ id: list[i]!.id, x, y }));
  it('asks about the hardest, then latest, that only one of us knew', () => {
    expect(pickFollowUp(list, rows([0, 1], [0, 2], [1, 0], [0, 1]))).toMatchObject({ kind: 'knew', seat: 1, step: { id: 'c' } });
  });
  it('falls back to a shared miss, then to the payoff lines', () => {
    expect(pickFollowUp(list, rows([0, 0], [2, 2], [1, 3], [0, 0]))).toMatchObject({ kind: 'twin', option: 'c', step: { id: 'b' } });
    expect(pickFollowUp(list, rows([0, 0], [1, 2], [1, 3], [0, 0]))).toEqual({ kind: 'repeat' });
  });
});
