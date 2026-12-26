// The shared score of a two-phone match (spec 5.4.1, 5.4.2). The host runs this reducer; both phones read its state.
// Every input names the serve it belongs to, and anything about an older serve is ignored: that one rule makes
// duplicates, late messages and crossed messages harmless.
import { SERVE, WIN_SCORE } from './tuning';
import { other, type LiveMode, type Seat } from './types';
import { firstToward } from './volley';

export interface CourtState {
  score: [number, number];
  rally: number;
  /** Goes up on every serve, repeats included. */
  serveNo: number;
  toward: Seat;
  /** Play-clock ms; null while somebody holds the match. */
  serveAt: number | null;
  heldBy: Seat | null;
  longest: number;
  /** The last slip, for the drift-out picture. */
  last: { seat: Seat; n: number; x: number } | null;
}

export type CourtInput =
  | { k: 'slip'; rally: number; serveNo: number; n: number; x: number }
  | { k: 'replay'; serveNo: number }
  | { k: 'hold'; serveNo: number }
  | { k: 'resume'; serveNo: number };

export interface CourtResult { winner: Seat | null; score: [number, number]; longest: number; rallies: number }

export interface CourtCtx { from: string; players: readonly string[]; elapsed: number }

export const courtInit = (mode: LiveMode) => ({ seed }: { seed: number }): CourtState => ({
  score: [0, 0], rally: 1, serveNo: 1, toward: firstToward(seed),
  serveAt: mode === 'live' ? SERVE.waitMs : SERVE.rallyMs, heldBy: null, longest: 0, last: null,
});

export const seatOf = (players: readonly string[], id: string): Seat | null => {
  const at = players.indexOf(id);
  return at === 0 || at === 1 ? at : null;
};

export const courtReducer = (mode: LiveMode) => (state: CourtState, input: CourtInput, ctx: CourtCtx): CourtState => {
  // The seat is always the sender's own: a phone can only ever report its own slip.
  const seat = seatOf(ctx.players, ctx.from);
  if (seat === null || input.serveNo !== state.serveNo) return state;
  const serveNo = state.serveNo + 1;
  switch (input.k) {
    case 'slip': {
      if (state.heldBy !== null || input.rally !== state.rally) return state;
      const n = Number.isFinite(input.n) ? Math.max(0, Math.floor(input.n)) : 0;
      const scorer = other(seat);
      const score: [number, number] = [...state.score];
      if (mode === 'live') score[scorer] += 1;
      return {
        ...state, score, rally: state.rally + 1, serveNo, toward: scorer, serveAt: ctx.elapsed + SERVE.waitMs,
        longest: Math.max(state.longest, n), last: { seat, n, x: input.x },
      };
    }
    case 'replay':
      return state.heldBy === null ? { ...state, serveNo, serveAt: ctx.elapsed + SERVE.againMs } : state;
    case 'hold':
      return state.heldBy === null ? { ...state, serveNo, serveAt: null, heldBy: seat } : state;
    case 'resume':
      return state.heldBy === seat ? { ...state, serveNo, serveAt: ctx.elapsed + SERVE.againMs, heldBy: null } : state;
  }
};

export const courtResult = (mode: LiveMode) => (state: CourtState): CourtResult | null => {
  const done = mode === 'live' ? Math.max(...state.score) >= WIN_SCORE : state.last !== null;
  if (!done) return null;
  const winner: Seat | null = mode === 'live' ? (state.score[0] > state.score[1] ? 0 : 1) : null;
  return { winner, score: state.score, longest: state.longest, rallies: state.rally - 1 };
};
