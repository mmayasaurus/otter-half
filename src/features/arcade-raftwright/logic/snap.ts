// Where a dragged or tapped bundle would land (spec 4.4). Pure pixel maths.
import { bundle } from './bundles';
import { DECK, canPlace, type Board } from './deck';

export interface SnapLayout {
  x: number;
  y: number;
  cell: number;
}

export interface Spot {
  col: number;
  row: number;
}

/** A bundle may hang this many cells past the deck edge before its ghost disappears. */
export const EDGE_CELLS = 1.5;

/** Top-left pixel of the floating bundle: centred on the finger, its bottom edge `lift` above it. */
export function floatOrigin(code: number, cell: number, fingerX: number, fingerY: number, lift: number): { x: number; y: number } {
  const b = bundle(code);
  return { x: fingerX - (b.w * cell) / 2, y: fingerY - lift - b.h * cell };
}

/** Of the rounded origin and its eight neighbours, the legal one nearest to where the bundle really is. */
export function nearestSpot(board: Board, code: number, colF: number, rowF: number): Spot | null {
  const c0 = Math.round(colF);
  const r0 = Math.round(rowF);
  const order: Spot[] = [{ col: c0, row: r0 }];
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    for (let c = c0 - 1; c <= c0 + 1; c++) if (c !== c0 || r !== r0) order.push({ col: c, row: r });
  }
  let best: Spot | null = null;
  let bestD = Infinity;
  for (const spot of order) {
    if (!canPlace(board, code, spot.col, spot.row)) continue;
    const d = (spot.col - colF) ** 2 + (spot.row - rowF) ** 2;
    if (d < bestD - 1e-9) {
      best = spot;
      bestD = d;
    }
  }
  return best;
}

export function dragSnap(
  board: Board, code: number, layout: SnapLayout, fingerX: number, fingerY: number, lift: number,
): Spot | null {
  const b = bundle(code);
  const at = floatOrigin(code, layout.cell, fingerX, fingerY, lift);
  const colF = (at.x - layout.x) / layout.cell;
  const rowF = (at.y - layout.y) / layout.cell;
  const midC = colF + b.w / 2;
  const midR = rowF + b.h / 2;
  if (midC < -EDGE_CELLS || midC > DECK.cols + EDGE_CELLS || midR < -EDGE_CELLS || midR > DECK.rows + EDGE_CELLS) return null;
  return nearestSpot(board, code, colF, rowF);
}

/** The cell nearest the bounding-box centre; ties go to the topmost, then the leftmost. */
export function anchorCell(code: number): { col: number; row: number } {
  const b = bundle(code);
  let best = b.cells[0]!;
  let bestD = Infinity;
  for (const cell of b.cells) { // cells are sorted by row, then col
    const d = (cell[0] + 0.5 - b.w / 2) ** 2 + (cell[1] + 0.5 - b.h / 2) ** 2;
    if (d < bestD - 1e-9) {
      best = cell;
      bestD = d;
    }
  }
  return { col: best[0], row: best[1] };
}

/** Tap-to-place: the bundle's anchor goes on the tapped cell, then the same nine-spot search. */
export function tapSnap(board: Board, code: number, col: number, row: number): Spot | null {
  const a = anchorCell(code);
  return nearestSpot(board, code, col - a.col, row - a.row);
}
