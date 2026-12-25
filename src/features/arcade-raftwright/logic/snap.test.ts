import { describe, expect, test } from 'vitest';
import { emptyBoard } from './deck';
import { anchorCell, dragSnap, floatOrigin, nearestSpot, tapSnap } from './snap';

const LAYOUT = { x: 20, y: 30, cell: 40 };
const LIFT = 48;

/** The finger position that floats a w x h bundle exactly over (col, row), plus an offset in px. */
const finger = (w: number, h: number, col: number, row: number, dx = 0, dy = 0) =>
  ({ x: LAYOUT.x + (col + w / 2) * 40 + dx, y: LAYOUT.y + (row + h) * 40 + LIFT + dy });

const drag = (board: Uint8Array, code: number, p: { x: number; y: number }) => dragSnap(board, code, LAYOUT, p.x, p.y, LIFT);

describe('drag snap', () => {
  test('floats centred above the finger', () => {
    expect(floatOrigin(10, 40, 200, 300, 48)).toEqual({ x: 120, y: 212 });
  });

  test('rounds to the nearest cell', () => {
    const board = emptyBoard();
    expect(drag(board, 12, finger(2, 2, 3, 4))).toEqual({ col: 3, row: 4 });
    expect(drag(board, 12, finger(2, 2, 3, 4, 19, -19))).toEqual({ col: 3, row: 4 });
    expect(drag(board, 12, finger(2, 2, 3, 4, 21, 0))).toEqual({ col: 4, row: 4 });
  });

  test('slides to the nearest free neighbour when the spot is taken', () => {
    const board = emptyBoard();
    board[4 * 7 + 3] = 1;
    expect(drag(board, 1, finger(1, 1, 3, 4, 12, 0))).toEqual({ col: 4, row: 4 });
    expect(drag(board, 1, finger(1, 1, 3, 4, -12, 0))).toEqual({ col: 2, row: 4 });
  });

  test('ties go to the lower row, then the lower column', () => {
    const board = emptyBoard();
    board[4 * 7 + 3] = 1;
    expect(nearestSpot(board, 1, 3, 4)).toEqual({ col: 3, row: 3 });
    board[3 * 7 + 3] = 1;
    expect(nearestSpot(board, 1, 3, 4)).toEqual({ col: 2, row: 4 });
  });

  test('is pulled back in from just outside, and gives up further out', () => {
    const board = emptyBoard();
    expect(drag(board, 1, finger(1, 1, -1, 0))).toEqual({ col: 0, row: 0 });
    // The centre may be at most 1.5 cells outside the deck.
    expect(drag(board, 1, finger(1, 1, -2, 0, -1))).toBeNull();
    expect(drag(board, 1, finger(1, 1, 3, 9))).toEqual({ col: 3, row: 8 });
    expect(drag(board, 1, finger(1, 1, 3, 11))).toBeNull();
  });

  test('nothing within one cell fits: no ghost', () => {
    const board = emptyBoard().fill(1);
    board[0] = 0;
    expect(drag(board, 1, finger(1, 1, 3, 4))).toBeNull();
  });
});

describe('tap anchor', () => {
  test('is the cell nearest the middle, topmost then leftmost', () => {
    expect(anchorCell(1)).toEqual({ col: 0, row: 0 });
    expect(anchorCell(4)).toEqual({ col: 1, row: 0 });
    expect(anchorCell(10)).toEqual({ col: 1, row: 0 });
    expect(anchorCell(12)).toEqual({ col: 0, row: 0 });
    expect(anchorCell(39)).toEqual({ col: 1, row: 1 });
    expect(anchorCell(31)).toEqual({ col: 0, row: 1 }); // a knee has no middle cell; (0,1) and (1,2) tie, topmost wins
  });

  test('puts the anchor on the tapped cell and stays on the deck at its edges', () => {
    const board = emptyBoard();
    expect(tapSnap(board, 4, 3, 5)).toEqual({ col: 2, row: 5 });
    expect(tapSnap(board, 4, 0, 5)).toEqual({ col: 0, row: 5 });
    expect(tapSnap(board, 4, 6, 5)).toEqual({ col: 4, row: 5 });
    expect(tapSnap(board, 11, 2, 0)).toEqual({ col: 2, row: 0 });
  });
});
