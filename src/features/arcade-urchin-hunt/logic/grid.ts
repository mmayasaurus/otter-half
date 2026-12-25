// The one seam between the rules and the board kit: neighbour tables and packed boards.
import { neighborTable, packCells, tryUnpackCells } from '@/kits/arcade-board-kit';
import type { BoardSpec } from './spec';

/** "Neighbours" always means the eight surrounding cells. Memoised and frozen by the kit. */
export function nbrs(spec: BoardSpec): ReadonlyArray<ReadonlyArray<number>> {
  return neighborTable({ cols: spec.cols, rows: spec.rows }, 8);
}

/** King-move distance between two cells. */
export function chebyshev(spec: BoardSpec, a: number, b: number): number {
  const ar = Math.floor(a / spec.cols);
  const br = Math.floor(b / spec.cols);
  const dc = Math.abs((a - ar * spec.cols) - (b - br * spec.cols));
  const dr = Math.abs(ar - br);
  return dc > dr ? dc : dr;
}

export function rowCol(spec: BoardSpec, cell: number): { row: number; col: number } {
  const row = Math.floor(cell / spec.cols);
  return { row, col: cell - row * spec.cols };
}

/** One bit per cell → a short string for documents. */
export function packBits(cells: ArrayLike<number>): string {
  return packCells(cells, 1);
}

/** Inverse of packBits. A damaged string reads as an empty board instead of throwing. */
export function unpackBits(packed: string | undefined, count: number): Uint8Array {
  return (packed ? tryUnpackCells(packed, 1, count) : null) ?? new Uint8Array(count);
}

/** Two bits per cell (the hunt board). */
export function pack2(cells: ArrayLike<number>): string {
  return packCells(cells, 2);
}

export function unpack2(packed: string, count: number): Uint8Array {
  return tryUnpackCells(packed, 2, count) ?? new Uint8Array(count);
}

/** The cells whose value is non-zero, ascending. */
export function cellsOf(mask: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) out.push(i);
  return out;
}
