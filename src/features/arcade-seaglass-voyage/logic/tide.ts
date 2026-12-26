// Tide 15: most points in exactly fifteen moves on a free board. The same seed is the same contest.
import { createState, freePlayLevel, type Move, type SgState } from '@/kits/arcade-seaglass-kit';
import { RULES_VERSION, TIDE_MOVES, type Comfort } from './constants';
import { applyAttemptMove, type AttemptRun, type AttemptStep } from './attempt';
import type { TideContext } from './types';

/** Which board the address asks for: today's dip, a challenge, or a free one. */
export function tideLink(search: string): TideContext {
  const q = new URLSearchParams(search);
  const challengeId = q.get('challenge')?.trim();
  if (challengeId) return { kind: 'challenge', challengeId };
  const raftDay = q.get('daily')?.trim();
  return raftDay ? { kind: 'daily', raftDay } : { kind: 'free' };
}

export function newTideRun(seed: number, comfort: Comfort, context: TideContext, runId?: string): AttemptRun {
  const level = freePlayLevel(seed, TIDE_MOVES);          // comfort never changes the board or the move count
  const run: AttemptRun = {
    slot: 'tide', context, seed, rv: RULES_VERSION, comfort, state: createState(level, seed),
    activeMs: 0, wheelUsed: false, helped: false, bestMove: 0, longestChain: 0,
  };
  if (runId) run.runId = runId;
  return run;
}

export function isTideOver(state: Pick<SgState, 'movesLeft' | 'status'>): boolean {
  return state.movesLeft <= 0 || state.status !== 'playing';
}

/** A move in a tide run; nothing is accepted once the fifteenth has been made. */
export function tideMove(run: AttemptRun, move: Move): AttemptStep | null {
  if (isTideOver(run.state)) return null;
  return applyAttemptMove(run, move);
}

export function tideDetail(run: Pick<AttemptRun, 'bestMove' | 'longestChain'>): { bestMove: number; longestChain: number } {
  return { bestMove: run.bestMove, longestChain: run.longestChain };
}
