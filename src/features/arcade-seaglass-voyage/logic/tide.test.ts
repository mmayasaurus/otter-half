import { describe, expect, it } from 'vitest';
import { botMove, isLegalMove, serializeState, sgRng, type Move, type SgState } from '@/kits/arcade-seaglass-kit';
import { TIDE_MOVES } from './constants';
import { isTideOver, newTideRun, tideDetail, tideLink, tideMove } from './tide';

const bad = (s: SgState): Move => {
  for (let a = 0; a < 49; a++) if (!isLegalMove(s, { a, b: a + 7 })) return { a, b: a + 7 };
  throw new Error('every swap matched');
};

describe('Tide 15', () => {
  it('ends after exactly fifteen counted moves; invalid swaps do not count', () => {
    const rng = sgRng(1);
    let run = newTideRun(1234, 'calm', { kind: 'free' }, 'r1');
    expect(run.state.movesLeft).toBe(TIDE_MOVES);            // comfort never changes the contest
    const points: number[] = [];
    const chains: number[] = [];
    for (let i = 0; i < TIDE_MOVES; i++) {
      expect(isTideOver(run.state)).toBe(false);
      expect(tideMove(run, bad(run.state))!.counted).toBe(false);
      const r = tideMove(run, botMove(run.state, rng, 1)!)!;
      expect(r.counted).toBe(true);
      points.push(r.tally.points); chains.push(r.tally.chains);
      run = r.run;
    }
    expect(isTideOver(run.state)).toBe(true);
    expect(tideMove(run, { a: 0, b: 1 })).toBeNull();
    expect(run.state.score).toBe(points.reduce((a, b) => a + b, 0));
    expect(tideDetail(run)).toEqual({ bestMove: Math.max(...points), longestChain: Math.max(...chains) });
    expect(run.runId).toBe('r1');
  });
  it('is the same board for the same seed at any comfort', () => {
    const a = newTideRun(77, 'calm', { kind: 'daily', raftDay: '2026-05-01' });
    const b = newTideRun(77, 'choppy', { kind: 'daily', raftDay: '2026-05-01' });
    expect(serializeState(a.state)).toBe(serializeState(b.state));
  });
  it('reads the address the way the arcade does: a challenge before a dip, else a free board', () => {
    expect(tideLink('')).toEqual({ kind: 'free' });
    expect(tideLink('?daily=2026-05-01')).toEqual({ kind: 'daily', raftDay: '2026-05-01' });
    expect(tideLink('?daily=2026-05-01&challenge=c1')).toEqual({ kind: 'challenge', challengeId: 'c1' });
    expect(tideLink('?challenge=')).toEqual({ kind: 'free' });
  });
});
