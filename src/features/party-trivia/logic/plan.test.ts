import { describe, expect, it } from 'vitest';
import { CLIMB } from '../config';
import { step } from '../testing/fixtures';
import { climbStart, shortCfg } from './climb';
import { countOps, planClimb, planDaily, planDuel, talliesOf } from './plan';
import type { ClimbState, DailySummary, DuelSummary, SeatOrDraw } from './types';

const seats: [string, string] = ['ana', 'ben'];
const daily = (known: number): DailySummary =>
  ({ v: 1, kind: 'daily', seats, known, both: 0, onlyX: known, onlyY: 0, neither: 6 - known, twins: 0, each: [known, 0], rows: [] });
const duel = (winner: SeatOrDraw, over: Partial<DuelSummary> = {}): DuelSummary =>
  ({ v: 1, kind: 'duel', live: false, seats, scores: [300, 200], winner, decidedBy: 'points',
    rows: Array.from({ length: 7 }, (_, i) => ({ id: `q${i}`, x: 0, y: 1, pts: [100, 0] as [number, number] })), ...over });
const climb = (best: number, answered: number, over: Partial<ClimbState> = {}): ClimbState => ({
  ...climbStart(CLIMB, step('a')), best, phase: 'over', end: 'ropes',
  log: Array.from({ length: answered }, (_, i) => ({ id: `q${i}`, d: 1 as const, by: 0 as const, ok: true })), ...over,
});
const fields = (ops: ReturnType<typeof countOps>): string[] => ops.flatMap((op) => (op.op === 'inc' ? [`${op.field}+${op.by}`] : []));

describe('plans', () => {
  it('a daily pays both the standard tier and tells the feed only about a full six', () => {
    expect(planDaily('daily-1', '2026-12-25', daily(6)).input(0)).toMatchObject({ tier: 'standard', participants: seats, feed: { text: expect.any(String) } });
    expect(planDaily('daily-1', '2026-12-25', daily(5)).input(0)).not.toHaveProperty('feed');
  });
  it('a duel names the winner by member, and drops to the quick tier when fewer than five rounds counted', () => {
    expect(planDuel('d', duel(1)).input(0)).toMatchObject({ tier: 'standard', outcome: { kind: 'versus', winner: 'ben' } });
    expect(planDuel('d', duel('draw')).input(0).outcome).toEqual({ kind: 'versus', winner: 'draw' });
    const rows = duel(0).rows.map((row, i) => (i < 3 ? { ...row, void: true as const } : row));
    expect(planDuel('d', duel(0, { rows })).input(0).tier).toBe('quick');
    expect(planDuel('d', duel(0, { decidedBy: 'tiebreak' })).input(0).feed?.text).toContain('tide-breaker');
    expect([planDuel('d', duel(0)).row.path, planDuel('d', duel(0, { live: true })).row.path]).toEqual(['/s/d', '/r/d']);
  });
  it('a climb is a best only above the old one and from step four', () => {
    const input = (best: number, prev: number, answered = 9) => planClimb('c', seats, climb(best, answered), false).input(prev);
    expect(input(5, 4).outcome).toEqual({ kind: 'coop', stars: 0, best: true });
    expect(input(5, 5).outcome).toEqual({ kind: 'coop', stars: 0, best: false });
    expect(input(3, 0).outcome).toEqual({ kind: 'coop', stars: 0, best: false });
    expect(input(5, 4)).not.toHaveProperty('feed');
    expect(input(9, 6).feed?.text).toBe('set a new best on the Climb: step 9');
    expect(input(9, 6, 3).tier).toBe('quick');
    expect(planClimb('c', seats, climb(12, 14, { end: 'summit' }), false).input(12).feed?.text).toContain('all twelve');
  });
  it('a short climb pays the quick tier and never touches the best height', () => {
    const plan = planClimb('c', seats, climb(5, 7, { cfg: shortCfg(5), end: 'summit' }), true);
    expect(plan.input(0)).toMatchObject({ tier: 'quick', outcome: { kind: 'coop', stars: 3 }, summaryLine: 'Reached step 5 of 5 in Trivia Tides' });
    expect(plan.input(0).outcome).not.toHaveProperty('best');
    expect(countOps('c', plan.row, 'ana', 1, 3)).toHaveLength(2);
  });
});

describe('countOps', () => {
  it('opens with the guard, so a second phone changes nothing', () => {
    expect(countOps('d', planDuel('d', duel(1)).row, 'ana', 5, 0)[0]).toMatchObject({ op: 'set', coll: 'party-trivia.counted', id: 'd', opts: { ifRev: 0 } });
  });
  it('adds one duel to the right side of the record', () => {
    expect(fields(countOps('d', planDuel('d', duel(1)).row, 'ana', 5, 0))).toEqual(['duels+1', 'duelWins.ben+1']);
    expect(fields(countOps('d', planDuel('d', duel('draw')).row, 'ana', 5, 0))).toEqual(['duels+1', 'duelLevel+1']);
  });
  it('counts what a daily knew, and sends no empty increments', () => {
    expect(fields(countOps('x', planDaily('x', 'd', daily(4)).row, 'ana', 5, 0))).toEqual(['dailies+1', 'dailyKnown+4']);
    expect(fields(countOps('x', planDaily('x', 'd', daily(0)).row, 'ana', 5, 0))).toEqual(['dailies+1']);
  });
  it('keeps the higher climb and stores the height there was to beat', () => {
    const ops = countOps('c', planClimb('c', seats, climb(12, 14, { end: 'summit' }), false).row, 'ana', 5, 9);
    expect(fields(ops)).toEqual(['climbs+1', 'climbStars+3', 'summits+1']);
    expect(ops[1]).toMatchObject({ data: { climb: { best: 12, prevBest: 9 } } });
    expect(ops.at(-1)).toMatchObject({ op: 'merge', patch: { climbBest: 12 } });
    expect(countOps('c', planClimb('c', seats, climb(5, 8), false).row, 'ana', 5, 9).at(-1)).toMatchObject({ patch: { climbBest: 9 } });
  });
  it('reads missing totals as zero', () => {
    expect(talliesOf({ duels: 2 })).toMatchObject({ duels: 2, dailies: 0, duelWins: {} });
  });
});
