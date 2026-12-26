import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { testGame } from '@/core/match/testing';
import { BEATS, PICKS, tossGame, type Pick, type TossState } from './toss';

const ctx = { rng: undefined as never, now: 0 };
const round = (state: TossState, a: Pick, b: Pick) => tossGame.move(tossGame.move(state, { pick: a }, 0, ctx), { pick: b }, 1, ctx);
const start: TossState = { scores: [0, 0], held: null, last: null };

describe('Tide Toss', () => {
  it('holds the kit invariants over random games', () => {
    const report = testGame(tossGame, { randomPlayouts: 200 });
    expect(report.wins[0]).toBeGreaterThan(50);
    expect(report.wins[1]).toBeGreaterThan(50);
  });

  it('scores every pair of picks', () => {
    for (const a of PICKS) {
      for (const b of PICKS) {
        const winner = a === b ? null : BEATS[a] === b ? 0 : 1;
        expect(round(start, a, b)).toEqual({ scores: [winner === 0 ? 1 : 0, winner === 1 ? 1 : 0], held: null, last: { picks: [a, b], winner } });
      }
    }
  });

  it('ends at two points and refuses anything after that', () => {
    const end = round(round(start, 'shell', 'kelp'), 'wave', 'shell');
    expect(tossGame.result(end)).toEqual({ winner: 0, reason: 'target', scores: [2, 0] });
    expect(tossGame.turn(end)).toBeNull();
    try {
      tossGame.move(end, { pick: 'shell' }, 0, ctx);
      expect.unreachable();
    } catch (err) {
      expect(isIllegalMove(err)).toBe(true);
    }
  });
});
