// Which learner line fits a position. Pure: the shell decides when to show it, and only asks while hints are on.
import type { Seat } from '@/kits/table-core-kit';
import { COACH, fill } from './content';
import { colOf, game, heightOf, landingCell, winsNow, windowsOf, type FourMove, type FourState } from './rules';

/** One line for the side to move, or null when the shell's general advice will do. */
export function coachLine(s: FourState, me: Seat): string | null {
  if (s.over) return null;
  if (s.ply < 2) return COACH.lowest;
  const middle = (s.cols - 1) / 2;
  if (s.ply < 4 && heightOf(s, middle) < s.rows) return COACH.middle;

  // stretches where only one cell keeps me from a line
  const nearly = windowsOf(s).flatMap((cells) => {
    const gaps = cells.filter((c) => !s.cells[c]);
    return gaps.length === 1 && cells.every((c) => !s.cells[c] || s.cells[c] === me + 1) ? [{ cells, gap: gaps[0]! }] : [];
  });
  const slanted = (cells: readonly number[]): boolean => {
    const step = cells[1]! - cells[0]!;
    return step !== 1 && step !== s.rows;
  };
  if (nearly.some((w) => slanted(w.cells))) return COACH.slants;
  if (nearly.some((w) => landingCell(s, colOf(s, w.gap)) !== w.gap)) return COACH.setUp;

  for (let col = 0; col < s.cols; col++) if (heightOf(s, col) === s.rows - 1) return fill(COACH.oneLeft, { C: col + 1 });
  if (s.ply % 8 === 3) return COACH.slide;
  if (s.ply % 8 === 7) return COACH.undo;
  return null;
}

/** Columns where the other side would finish a line if it could drop there next. */
export function threatsAgainst(s: FourState, me: Seat): number[] {
  if (s.over || s.turn !== me) return [];
  const them: Seat = me === 0 ? 1 : 0;
  return game.legalMoves(s, me).filter((m: FourMove) => m.t === 'drop' && winsNow(s, m, them)).map((m) => m.col);
}

export function threatLine(columns: readonly number[]): string | null {
  if (!columns.length) return null;
  return columns.length === 1 ? fill(COACH.threat, { C: columns[0]! + 1 }) : COACH.threats;
}
