// Friendly words about moves: why one is not possible (spec 4.9), and the line for the log (4.10). Pure.
import type { Seat } from '@/kits/table-core-kit';
import { CLAIM, DRAW_LINES, PIECE_NAMES, SHAPES, WHY, belongsTo } from './content';
import type { DrawReason } from './content';
import { cellOf, colourOf, fileOf, isCell, kingCell, legalFrom, open, readFen, rowOf, squareOf } from './engine';
import type { Colour, Man } from './engine';
import type { ChessEvent, ChessState } from './rules';

export interface Attempt {
  from: number;
  /** Left out: the tapped piece could not even be selected. */
  to?: number;
}
export interface WhyNot {
  line: string;
  pulse?: number[];
}

/** Cells strictly between two cells on one line, nearest first; null when they do not share a line. */
export function between(from: number, to: number): number[] | null {
  const df = fileOf(to) - fileOf(from);
  const dr = rowOf(to) - rowOf(from);
  if ((df === 0 && dr === 0) || (df !== 0 && dr !== 0 && Math.abs(df) !== Math.abs(dr))) return null;
  const step = Math.sign(dr) * 8 + Math.sign(df);
  const cells: number[] = [];
  for (let c = from + step; c !== to; c += step) cells.push(c);
  return cells;
}

/** The first piece in the way of a move that would otherwise fit, or null. */
function blocker(man: Man, to: number, at: ReadonlyMap<number, Man>): number | null {
  const { cell, piece, colour } = man;
  const df = fileOf(to) - fileOf(cell);
  const dr = rowOf(to) - rowOf(cell);
  const straight = df === 0 || dr === 0;
  if (piece === 'p') {
    const ahead = colour === 'w' ? -1 : 1;
    const home = colour === 'w' ? 6 : 1;
    if (df !== 0 || (dr !== ahead && !(dr === 2 * ahead && rowOf(cell) === home))) return null;
    return [cell + 8 * ahead, to].find((c) => at.has(c)) ?? null;
  }
  if (!(piece === 'q' || (piece === 'r' && straight) || (piece === 'b' && !straight))) return null;
  return between(cell, to)?.find((c) => at.has(c)) ?? null;
}

function castlingProblem(s: ChessState, king: Man, to: number, at: ReadonlyMap<number, Man>): string {
  const short = to > king.cell;
  const letter = short ? 'k' : 'q';
  if (!readFen(s.fen).castling.includes(king.colour === 'w' ? letter.toUpperCase() : letter)) return WHY.castleRights;
  const row = king.cell - fileOf(king.cell);
  if ((between(king.cell, short ? row + 7 : row) ?? []).some((c) => at.has(c))) return WHY.castleBlocked;
  return s.check ? WHY.castleInCheck : WHY.castleWatched;
}

/** Why this tap or move does nothing; null when there is nothing to say. First match wins, as in the spec's table. */
export function whyNot(s: ChessState, a: Attempt, seat: Seat, names?: readonly [string, string]): WhyNot | null {
  const { men, turn } = readFen(s.fen);
  const mine: Colour = colourOf(seat, s.light);
  if (s.over || turn !== mine || !isCell(a.from)) return null;
  const at = new Map(men.map((m) => [m.cell, m]));
  const man = at.get(a.from);
  if (!man) return null;
  if (man.colour !== mine) return { line: names ? belongsTo(names[seat === 0 ? 1 : 0]) : WHY.notYours };

  const { to } = a;
  const fits = (m: { from: number; to: number }): boolean => m.from === a.from && (to === undefined || m.to === to);
  if (legalFrom(s.fen).some(fits)) return null;

  if (man.piece === 'k' && to !== undefined && fileOf(a.from) === 4 && Math.abs(to - a.from) === 2 && rowOf(to) === rowOf(a.from)) {
    const line = castlingProblem(s, man, to, at);
    // castling that fails for check alone has a line of its own; any other king in check should look at the check first
    if (!s.check || line === WHY.castleInCheck) return { line };
  }
  const king = kingCell(men, mine);
  if (s.check) return { line: WHY.inCheck, pulse: [king] };
  // Listed without looking at the king, but not legal: the king would be exposed.
  if (open(s.fen).raw.moves(false).some((m) => fits({ from: cellOf(m.from), to: cellOf(m.to) }))) {
    return man.piece === 'k' ? { line: WHY.kingWatched } : { line: WHY.pinned, pulse: [king] };
  }
  if (to !== undefined && at.get(to)?.colour === mine) return { line: WHY.ownPiece };
  const block = to === undefined ? null : blocker(man, to, at);
  if (block !== null) return { line: WHY.blocked, pulse: [block] };
  if (!legalFrom(s.fen).some((m) => m.from === a.from)) return { line: WHY.stuck };
  return { line: SHAPES[man.piece] };
}

/** The contract's version: the shell and `apply` ask with a whole move, in whatever shape it arrived. */
export function explainIllegal(s: ChessState, attempt: unknown, seat: Seat): string | null {
  const a = attempt as Partial<Attempt> | null;
  if (typeof a !== 'object' || a === null || !isCell(a.from)) return null;
  return whyNot(s, { from: a.from, ...(isCell(a.to) ? { to: a.to } : {}) }, seat)?.line ?? null;
}

/** One line per event, with plain words and the notation, so the log teaches the notation. */
export function describe(e: ChessEvent, names: [string, string]): string {
  const name = names[e.seat];
  if (e.t === 'claim') return `${name} calls it a draw: ${CLAIM.log[e.reason]}`;
  if (e.t === 'end') return DRAW_LINES[e.reason as DrawReason] ?? DRAW_LINES.agreed;
  const piece = PIECE_NAMES[e.piece];
  const what = e.rook ? `castles ${e.to > e.from ? 'short' : 'long'}`
    : e.captured ? `${piece} takes ${PIECE_NAMES[e.captured.piece]} on ${squareOf(e.to)}${e.ep ? ', in passing' : ''}`
    : `${piece} to ${squareOf(e.to)}`;
  const grown = e.promo ? `, becomes a ${PIECE_NAMES[e.promo]}` : '';
  return `${e.no}${e.light ? '.' : '…'} ${name}: ${what}${grown} (${e.san})${e.mate ? ', checkmate' : e.check ? ', check' : ''}`;
}
