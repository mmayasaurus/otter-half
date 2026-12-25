// The current: one marked row drifts a step sideways every few valid moves (spec 4.10).
import { SG_COLS } from './constants';
import { type Bytes, isBarnacle, isHole, isTangled, SAND_BITS, TILE_BITS } from './board';
import type { CurrentSpec } from './types';

/** The row's movable cells in column order: not a hole, not a barnacle, not holding a tangled tile. */
export function movableCells(b: Bytes, row: number): number[] {
  const out: number[] = [];
  for (let col = 0; col < SG_COLS; col++) {
    const i = row * SG_COLS + col;
    const c = b[i];
    if (isHole(c) || isBarnacle(c) || isTangled(c)) continue;
    out.push(i);
  }
  return out;
}

/**
 * Shifts the row one step. The tile in movable cell k moves to movable cell k + dir, wrapping at the ends.
 * Sand, holes and barnacles stay. Returns the moves, or [] when fewer than two cells can move.
 */
export function shiftRow(b: Bytes, spec: Pick<CurrentSpec, 'row' | 'dir'>): Array<{ from: number; to: number }> {
  const cells = movableCells(b, spec.row);
  const n = cells.length;
  if (n < 2) return [];
  const tiles = cells.map((i) => b[i] & TILE_BITS);
  const moves: Array<{ from: number; to: number }> = [];
  for (let k = 0; k < n; k++) {
    const target = cells[(k + spec.dir + n) % n];
    b[target] = (b[target] & SAND_BITS) | tiles[k];
    moves.push({ from: cells[k], to: target });
  }
  return moves;
}
