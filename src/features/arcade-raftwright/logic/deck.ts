// The 7 x 9 deck: thin wrappers over the board kit's grid, shape and packing functions.
// The feature's own tests pin the behaviour, so a kit signature change only ever touches this file.
import { fitsAt, fullCols, fullRows, packCells, shapeCellsAt, unpackCells, type GridSize } from '@/kits/arcade-board-kit';
import { bundle, turnCycle } from './bundles';

export const DECK: GridSize = { cols: 7, rows: 9 };
export const CELL_COUNT = DECK.cols * DECK.rows;

export type Board = Uint8Array;

export function emptyBoard(): Board {
  return new Uint8Array(CELL_COUNT);
}

export function packBoard(board: ArrayLike<number>): string {
  return packCells(board, 3);
}

export function unpackBoard(packed: string): Board {
  return unpackCells(packed, 3, CELL_COUNT);
}

export const EMPTY_BOARD: string = packBoard(emptyBoard());

/** Every cell of the bundle at origin (col, row) is in bounds and empty. */
export function canPlace(board: Board, code: number, col: number, row: number): boolean {
  return fitsAt(DECK, bundle(code).shape, col, row, (i) => board[i] === 0);
}

/** Cell indices the bundle covers at (col, row), in the bundle's cell order. */
export function cellsAt(code: number, col: number, row: number): number[] {
  return shapeCellsAt(DECK, bundle(code).shape, col, row);
}

function fitsAsIs(board: Board, code: number): boolean {
  const b = bundle(code);
  for (let row = 0; row <= DECK.rows - b.h; row++) {
    for (let col = 0; col <= DECK.cols - b.w; col++) {
      if (canPlace(board, code, col, row)) return true;
    }
  }
  return false;
}

/** Any origin; with `rotation`, any of the bundle's quarter turns. */
export function fitsAnywhere(board: Board, code: number, rotation: boolean): boolean {
  if (!rotation) return fitsAsIs(board, code);
  for (const c of turnCycle(code)) if (fitsAsIs(board, c)) return true;
  return false;
}

/** Full rows and columns of the deck as it stands (all detected at once). */
export function fullLines(board: Board): { rows: number[]; cols: number[] } {
  const filled = (i: number) => board[i] !== 0;
  return { rows: fullRows(DECK, filled), cols: fullCols(DECK, filled) };
}

/** Rows and columns that placing this bundle here would complete. The board is not changed. */
export function wouldComplete(board: Board, code: number, col: number, row: number): { rows: number[]; cols: number[] } {
  if (!canPlace(board, code, col, row)) return { rows: [], cols: [] };
  const next = board.slice();
  for (const i of cellsAt(code, col, row)) next[i] = 1;
  return fullLines(next);
}

export function filledCount(board: Board): number {
  let n = 0;
  for (let i = 0; i < board.length; i++) if (board[i] !== 0) n += 1;
  return n;
}
