import { describe, expect, it } from 'vitest';
import { isMilestone } from '../config';
import { ZERO, applyResult } from './tallies';
import type { Counted } from './tallies';
import type { Tallies } from './types';

const solved = (more: Partial<Counted> = {}): Counted => ({ outcome: 'solved', points: 2, value: 2, guesses: ['a'], month: '2026-05', ...more });
const at = (run: number, best: number): Tallies => ({ ...ZERO, run, best });

describe('applyResult', () => {
  it('counts the first glyph', () => {
    expect(applyResult(ZERO, solved())).toEqual({ runAfter: 1, newBest: false,
      next: { v: 1, rounds: 1, solved: 1, points: 2, run: 1, best: 1, firstTry: 1, hard: 0, months: ['2026-05'] } });
  });
  it('knows first tries and hard ones', () => {
    const { next } = applyResult(ZERO, solved({ value: 3, points: 1, guesses: ['a', 'b', 'c'] }));
    expect([next.firstTry, next.hard, next.points]).toEqual([0, 1, 1]);
  });
  it('calls a longest run new from three on, and only when it is longer', () => {
    expect(applyResult(at(1, 1), solved()).newBest).toBe(false);
    expect(applyResult(at(2, 2), solved()).newBest).toBe(true);
    expect(applyResult(at(4, 5), solved()).newBest).toBe(false);
    expect(applyResult(at(5, 5), solved())).toMatchObject({ newBest: true, runAfter: 6 });
  });
  it('starts the run fresh and takes nothing else', () => {
    const before = { ...ZERO, rounds: 9, solved: 9, points: 20, run: 9, best: 9 };
    for (const outcome of ['missed', 'stumped'] as const) {
      expect(applyResult(before, solved({ outcome, points: 0 }))).toMatchObject({ runAfter: 0, newBest: false, next: { rounds: 10, solved: 9, points: 20, run: 0, best: 9 } });
    }
  });
  it('lists months newest first, once', () => {
    const one = applyResult(ZERO, solved()).next;
    const two = applyResult(one, solved({ month: '2026-06' })).next;
    expect(applyResult(two, solved()).next.months).toEqual(['2026-06', '2026-05']);
  });
});

it('milestones', () => {
  expect(Array.from({ length: 251 }, (_, i) => i).filter(isMilestone)).toEqual([5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 250]);
});
