// Three in a Row — the rules as a pure module. No React, no SDK, no clock, no Math.random: everything the
// game needs comes in through the arguments, so both phones (and the tests) always agree.
import { defineGame, IllegalMove, type AiLevel, type MatchRng, type Seat } from '@/core/match/game';

/** Seat 0 plays shells, seat 1 plays stars. */
export type Cell = Seat | null;

export interface State {
  /** Nine squares, row by row. */
  cells: Cell[];
  next: Seat;
  winner: Seat | 'draw' | null;
  /** The three winning squares. */
  line: number[] | null;
}

export interface Move {
  cell: number;
}

export const LINES: readonly (readonly number[])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const MARK_NAMES = ['Shells', 'Stars'] as const;

export function winningLine(cells: readonly Cell[]): number[] | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (cells[a] !== null && cells[a] === cells[b] && cells[a] === cells[c]) return [...line];
  }
  return null;
}

export function emptyCells(cells: readonly Cell[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < cells.length; i++) if (cells[i] === null) out.push(i);
  return out;
}

function other(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}

// ---- AI ----------------------------------------------------------------------------------------------------

const memo = new Map<string, number>();

/**
 * Negamax over the whole game tree (at most a few thousand positions, memoised): the value of a position for
 * the seat to move. Positive = that seat wins; larger = sooner.
 */
function value(cells: Cell[], seat: Seat): number {
  const key = cells.map((c) => (c === null ? '-' : c)).join('') + seat;
  const known = memo.get(key);
  if (known !== undefined) return known;
  const empty = emptyCells(cells);
  let best: number;
  if (winningLine(cells)) best = -(empty.length + 1); // the previous player completed a line
  else if (empty.length === 0) best = 0;
  else {
    best = -Infinity;
    for (const cell of empty) {
      cells[cell] = seat;
      best = Math.max(best, -value(cells, other(seat)));
      cells[cell] = null;
    }
  }
  memo.set(key, best);
  return best;
}

/** Every move that is as good as the best one for `seat` (perfect play). */
export function bestMoves(state: State, seat: Seat): Move[] {
  const cells = state.cells.slice();
  let best = -Infinity;
  let moves: Move[] = [];
  for (const cell of emptyCells(cells)) {
    cells[cell] = seat;
    const score = -value(cells, other(seat));
    cells[cell] = null;
    if (score > best) {
      best = score;
      moves = [{ cell }];
    } else if (score === best) moves.push({ cell });
  }
  return moves;
}

/** A square that completes a line for `seat` right now, if there is one. */
function finishingCell(cells: readonly Cell[], seat: Seat): number | null {
  for (const cell of emptyCells(cells)) {
    const next = cells.slice();
    next[cell] = seat;
    if (winningLine(next)) return cell;
  }
  return null;
}

/**
 * easy: plays at random, and only sometimes spots a line it could finish.
 * medium: finishes its own lines, blocks yours, and otherwise finds the best square about half the time.
 * hard: perfect play — it cannot be beaten (it picks at random among equally good squares, so games vary).
 */
export function chooseMove(state: State, seat: Seat, level: AiLevel, rng: MatchRng): Move {
  const empty = emptyCells(state.cells);
  if (level === 'hard') return rng.pick(bestMoves(state, seat));
  const win = finishingCell(state.cells, seat);
  if (level === 'easy') {
    if (win !== null && rng.chance(0.5)) return { cell: win };
    return { cell: rng.pick(empty) };
  }
  if (win !== null) return { cell: win };
  const block = finishingCell(state.cells, other(seat));
  if (block !== null) return { cell: block };
  return rng.chance(0.5) ? rng.pick(bestMoves(state, seat)) : { cell: rng.pick(empty) };
}

// ---- the game ----------------------------------------------------------------------------------------------

export const game = defineGame<State, Move>({
  id: 'meta-demo-match',
  name: 'Three in a Row',
  icon: '🐚',
  setup: () => ({ cells: Array<Cell>(9).fill(null), next: 0, winner: null, line: null }),
  turn: (s) => (s.winner !== null ? null : s.next),
  moves: (s, seat) => (s.winner !== null || s.next !== seat ? [] : emptyCells(s.cells).map((cell) => ({ cell }))),
  move: (s, move, seat) => {
    if (s.winner !== null) throw new IllegalMove('This game is already over');
    if (s.next !== seat) throw new IllegalMove('It is not your turn yet');
    if (!move || !Number.isInteger(move.cell) || move.cell < 0 || move.cell > 8) throw new IllegalMove('Pick a square on the board');
    if (s.cells[move.cell] !== null) throw new IllegalMove('That square is taken');
    const cells = s.cells.slice();
    cells[move.cell] = seat;
    const line = winningLine(cells);
    const winner = line ? seat : emptyCells(cells).length === 0 ? 'draw' : null;
    return { cells, next: other(seat), winner, line };
  },
  result: (s) => (s.winner === null ? null : { winner: s.winner, reason: s.winner === 'draw' ? 'full-board' : 'line' }),
  ai: chooseMove,
  summary: (s) => {
    const placed = 9 - emptyCells(s.cells).length;
    return placed === 0 ? 'Fresh board' : `${placed} of 9 squares taken`;
  },
});
