// One quiet hint for whoever is still learning. Pure; the shell decides when to show it.
import { COACH } from './content';
import { canPlace, cornersOf, type RvState } from './rules';
import type { Seat } from '@/kits/table-core-kit';

export function coachLine(view: RvState, me: Seat): string | null {
  const { cells, size, ply } = view;
  if (view.over || view.phase === 'centre') return null;
  if (ply < 2) return COACH.dots;
  const corners = cornersOf(size);
  if (corners.some((cell) => canPlace(cells, size, cell, me))) return COACH.corner;
  const last = size - 1;
  const giveaway = corners.some((corner) => {
    if (cells[corner] !== 0) return false;
    const row = corner < size ? 1 : last - 1;
    const col = corner % size === 0 ? 1 : last - 1;
    return canPlace(cells, size, row * size + col, me);
  });
  if (giveaway) return COACH.gift;
  if (cells.reduce((open: number, spot) => open + (spot === 0 ? 1 : 0), 0) <= 14) return COACH.late;
  // my own moves come at every other ply, so count in pairs
  return Math.floor(ply / 2) % 2 === 1 ? COACH.choices : COACH.few;
}
