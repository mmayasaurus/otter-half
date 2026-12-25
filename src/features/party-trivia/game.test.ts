import { describe, expect, it } from 'vitest';
import { testGame } from '@/core/match/testing';
import { CLIMB } from './config';
import { climbGame } from './game';
import { shortCfg, starsFor } from './logic/climb';
import type { ClimbMove, ClimbState, Difficulty, Seat, StepItem } from './logic/types';
import { step } from './testing/fixtures';

const item = (id: string, d: Difficulty = 1): StepItem => step(id, d, 1);
const next = (s: ClimbState): StepItem => item(`q-${s.t + 1}`, 2);

/** Every move the board can offer the seat on turn, with a fair share of right answers. */
function moves(s: ClimbState, seat: Seat): ClimbMove[] {
  if (s.phase === 'over') return [];
  if (s.phase === 'asked') {
    if (seat === s.answerer) return [];
    const tools = s.tools[seat];
    return [{ t: 'back' }, ...(tools.half ? [{ t: 'half' } as const] : []), ...(tools.swap ? [{ t: 'swap', note: 'mine' } as const] : [])];
  }
  if (seat !== s.answerer) return [];
  const open = [0, 1, 2, 3].filter((pick) => !s.hidden.includes(pick));
  const right: ClimbMove = { t: 'answer', pick: s.q.a, next: next(s) };
  return [right, right, right, ...open.map((pick): ClimbMove => ({ t: 'answer', pick, next: next(s) })), ...(s.asked ? [] : [{ t: 'ask' } as const])];
}

describe('climbGame on the match kit', () => {
  it('plays to the end whatever the moves, for the long and the short climb', () => {
    const report = testGame(climbGame, {
      randomPlayouts: 60, maxMoves: 400, moves,
      config: [CLIMB, shortCfg(3), shortCfg(5), shortCfg(7)].map((cfg) => ({ cfg, first: item('q-1') })),
      check: (s) => {
        expect(s.best).toBeLessThanOrEqual(s.cfg.steps);
        expect(s.ropes).toBeGreaterThanOrEqual(0);
        expect(s.hidden).not.toContain(s.q.a);
        expect(starsFor(s.cfg, s.best)).toBeLessThanOrEqual(3);
      },
    });
    expect(report.unfinished).toBe(0);
    expect(report.coopWins).toBeGreaterThan(0);
    expect(report.coopLosses).toBeGreaterThan(0);
  });

  it('pays, counts and posts nothing by itself', () => {
    expect(climbGame.rewardRules.coopWinPearls + climbGame.rewardRules.xp).toBe(0);
    expect([climbGame.feed, climbGame.stats, climbGame.basePath]).toEqual([false, false, '/climb']);
  });
});
