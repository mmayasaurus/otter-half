import { describe, expect, it } from 'vitest';
import { ZERO, applyResult } from './tallies';
import type { SettledRound } from './tallies';

const solved: SettledRound = { outcome: 'solved', points: 2, tier: 2, source: 'pack', at: 10 };

describe('applyResult', () => {
  it('grows the run and calls a best only from three on', () => {
    let t = ZERO;
    const bests: boolean[] = [];
    for (let i = 0; i < 4; i++) { const r = applyResult(t, solved); t = r.next; bests.push(r.newBest); expect(r.runAfter).toBe(i + 1); }
    expect(bests).toEqual([false, false, true, true]);
    expect(t).toMatchObject({ run: 4, best: 4, points: 8, rounds: 4, solved: 4 });
  });
  it.each(['missed', 'passed'] as const)('starts a fresh run on %s and takes nothing away', (outcome) => {
    const before = { ...ZERO, run: 6, best: 9, points: 20, rounds: 12, solved: 10 };
    const r = applyResult(before, { ...solved, outcome, points: 0 });
    expect(r).toMatchObject({ runAfter: 0, newBest: false, next: { run: 0, best: 9, points: 20, rounds: 13, solved: 10 } });
  });
  it('is no new best while catching up', () => {
    expect(applyResult({ ...ZERO, run: 4, best: 9 }, solved).newBest).toBe(false);
    expect(applyResult({ ...ZERO, run: 9, best: 9 }, solved).newBest).toBe(true);
  });
  it('counts hard words and bottles, only when solved, and a solve worth nothing', () => {
    expect(applyResult(ZERO, { ...solved, tier: 3, points: 0 }).next).toMatchObject({ threes: 1, bottles: 0, points: 0, run: 1 });
    expect(applyResult(ZERO, { ...solved, source: 'custom' }).next).toMatchObject({ threes: 0, bottles: 1 });
    expect(applyResult(ZERO, { ...solved, outcome: 'missed', tier: 3, source: 'custom' }).next).toMatchObject({ threes: 0, bottles: 0 });
  });
});
