// What a finger, a tap or a key means on the board (spec 9.2). Pure decisions; SwapBoard owns the events.
import { areAdjacent, at, colOf, rowOf } from '../board';
import { SG_COLS, SG_ROWS } from '../constants';
import type { Move } from '../types';

export const swipeThreshold = (cellPx: number): number => Math.max(14, 0.3 * cellPx);

function step(cell: number, dc: number, dr: number): number | null {
  const col = colOf(cell) + dc;
  const row = rowOf(cell) + dr;
  return col >= 0 && row >= 0 && col < SG_COLS && row < SG_ROWS ? at(col, row) : null;
}

/**
 * The neighbour a drag from `cell` has committed to: a cell index, 'edge' when it points off the board, or
 * null while the finger has not travelled far enough or is not clearly moving along one axis.
 */
export function swipeTarget(cell: number, dx: number, dy: number, cellPx: number): number | 'edge' | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const major = Math.max(ax, ay);
  if (major < swipeThreshold(cellPx) || major < 1.5 * Math.min(ax, ay)) return null;
  return (ax > ay ? step(cell, Math.sign(dx), 0) : step(cell, 0, Math.sign(dy))) ?? 'edge';
}

/** How far the pressed piece follows the finger: along the stronger axis, at most half a cell. */
export function followOffset(dx: number, dy: number, cellPx: number): { dx: number; dy: number } {
  const lim = cellPx / 2;
  const hold = (v: number): number => Math.min(lim, Math.max(-lim, v));
  return Math.abs(dx) >= Math.abs(dy) ? { dx: hold(dx), dy: 0 } : { dx: 0, dy: hold(dy) };
}

export interface Choice { selected: number | null; move?: Move; }

/** Tap a piece to select it, a neighbour to swap, the same piece to let go, anything else to move the ring. */
export function tapChoice(selected: number | null, cell: number, canSelect: boolean): Choice {
  if (selected === cell) return { selected: null };
  if (selected !== null && areAdjacent(selected, cell)) return { selected: null, move: { a: selected, b: cell } };
  return { selected: canSelect ? cell : null };
}

export interface Cursor { cursor: number; selected: number | null; }
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

/** What a key does, or null when the board has no use for it (and must let it through). */
export function keyChoice(state: Cursor, key: string, canSelect: (cell: number) => boolean): (Cursor & { move?: Move }) | null {
  const arrow = ARROWS[key];
  if (arrow) {
    const target = step(state.cursor, arrow[0], arrow[1]);
    if (target === null) return { ...state };
    if (state.selected !== null) return { cursor: target, selected: null, move: { a: state.selected, b: target } };
    return { cursor: target, selected: null };
  }
  if (key === 'Enter' || key === ' ') {
    if (state.selected !== null) return { cursor: state.cursor, selected: null };
    return { cursor: state.cursor, selected: canSelect(state.cursor) ? state.cursor : null };
  }
  if (key === 'Escape' && state.selected !== null) return { cursor: state.cursor, selected: null };
  return null;
}
