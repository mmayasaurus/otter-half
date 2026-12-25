// Shared by this kit's own tests; not exported from index.ts.
import type { BotLevel, BotSpec, LevelTuning, Seat, Strategy } from './types';
import { tuneLevels } from './levels';
import { alphaBeta } from './strategies/alphaBeta';
import { greedy } from './strategies/simple';
import { fixtures, ladderScore } from './testing';
import type { LadderMove, LadderState, NimMove, NimState, TicMove, TicState } from './testing';

export const LONG = 1500;

/** The same tuning at every level. */
export function flat(patch: Partial<LevelTuning>): Record<BotLevel, LevelTuning> {
  const t = { blunderRate: 0, evalNoise: 0, timeBoxMs: LONG, ...patch };
  return tuneLevels({ ripple: t, swell: t, surge: t });
}

export const ticSearch: Strategy<TicState, TicMove> = alphaBeta({ evaluate: () => 0 });
export const ticSpec = (levels: Record<BotLevel, LevelTuning>): BotSpec<TicState, TicMove> => ({
  game: fixtures.ticTacToe, strategy: ticSearch, levels,
});
export function tic(x: number[], o: number[], turn: Seat = 0): TicState {
  const cells = Array<Seat | null>(9).fill(null);
  for (const c of x) cells[c] = 0;
  for (const c of o) cells[c] = 1;
  return { cells, turn };
}

export const nimSpec = (depth: number): BotSpec<NimState, NimMove> => ({
  game: fixtures.nim, strategy: alphaBeta({ evaluate: () => 0 }), levels: flat({ depth }),
});
export const pile = (n: number, turn: Seat = 0): NimState => ({ pile: n, turn, last: null });

export const ladderSpec = (levels: Record<BotLevel, LevelTuning>): BotSpec<LadderState, LadderMove> => ({
  game: fixtures.ladder, strategy: greedy({ score: ladderScore }), levels,
});
export const rungs = (scores: number[]): LadderState => ({ scores, turn: 0, picked: null });
