// The passed board as a match-kit game (spec 5.2).
import { defineGame } from '@/core/match/game';
import type { Move } from '@/kits/arcade-seaglass-kit';
import { MAX_ROUNDS, PASS_GAME_ID } from './constants';
import { duelBotMove, duelMoves, reduceSwap, roundOf, setupDuel, type DuelState } from './duel';

export const passGame = defineGame<DuelState, Move, Record<string, never>>({
  id: PASS_GAME_ID,
  name: 'Tug of Tides',
  icon: '🌊',
  setup: ({ rng }) => setupDuel(rng),
  turn: (s) => (s.over ? null : s.turnSeat),
  move: (s, move, seat) => reduceSwap(s, move, seat),
  result: (s) => (s.over ? { winner: s.over.winner, reason: s.over.reason, scores: s.meters } : null),
  ai: (s, seat, level, rng) => duelBotMove(s, seat, level, rng),
  moves: (s) => duelMoves(s),
  summary: (s) => (s.over ? `${s.meters[0]} to ${s.meters[1]}` : `Round ${roundOf(s)} of ${MAX_ROUNDS}`),
  /** The recap carries the replay, so the document stays small. */
  historyLimit: 4,
  /** Called off without a trace before one full round. */
  minMoves: 4,
  /** Both partners get the same Shells, whoever takes the knot. */
  rewards: { win: 0, aiWin: { easy: 0, medium: 0, hard: 0 } },
});
