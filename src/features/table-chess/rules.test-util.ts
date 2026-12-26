// Helpers for tests: states from a FEN, and playing a line in the notation of `encode`.
import type { Seat } from '@/kits/table-core-kit';
import { chessGame, decode, encode, keyOf, sideToMove } from './rules';
import type { ChessEvent, ChessState } from './rules';
import { open } from './engine';

export const RULES = {} as const;
/** Chess never draws from it. */
export const SEED = { seed: 'chess', n: 0 };
export const NAMES: [string, string] = ['Sam', 'Robin'];

export function fromFen(fen: string, light: Seat = 0): ChessState {
  return { fen, light, odds: null, ply: 0, reps: [keyOf(fen)], last: null, check: open(fen).chess.isCheck(), taken: ['', ''], over: null };
}
export const start = (firstSeat: Seat = 0): ChessState => chessGame.setup(RULES, SEED, { firstSeat });

export function line(s: ChessState, moves: string): { s: ChessState; events: ChessEvent[] } {
  let events: ChessEvent[] = [];
  for (const text of moves.split(' ').filter(Boolean)) {
    const done = chessGame.apply(s, decode(text), sideToMove(s));
    s = done.state;
    events = done.events;
  }
  return { s, events };
}
export const legalTexts = (s: ChessState): string[] => chessGame.legalMoves(s, sideToMove(s)).map(encode);
