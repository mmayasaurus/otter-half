// Strokes, auto-pebble and undo (spec 4.3). Nothing here knows about React, the DOM or who is playing.
import { UNDO_MAX } from './constants';
import { clueOf, lineCells, runsOf, sameRuns, type Axis, type CellState, type Clues } from './clues';

export type Tool = 'trace' | 'pebble';
export interface Stroke { cells: number[]; from: CellState; to: CellState }
export interface Change { i: number; before: CellState; after: CellState }

/** Touching sand applies the tool; touching anything else clears it. */
export function strokeTarget(tool: Tool, from: CellState): CellState {
  if (from !== 0) return 0;
  return tool === 'trace' ? 1 : 2;
}

/** The axis a stroke locks to when it first reaches a different grain. An exact diagonal is a row. */
export function lockAxis(size: number, start: number, at: number): Axis | null {
  if (start === at) return null;
  const dCol = Math.abs((at % size) - (start % size));
  const dRow = Math.abs(Math.floor(at / size) - Math.floor(start / size));
  return dCol >= dRow ? 'row' : 'col';
}

/** The inclusive range from the first grain to the pointer's projection on the locked line. */
export function strokeCells(size: number, start: number, axis: Axis | null, col: number, row: number): number[] {
  if (!axis) return [start];
  const clamp = (n: number): number => Math.min(size - 1, Math.max(0, n));
  const startCol = start % size;
  const startRow = Math.floor(start / size);
  const from = axis === 'row' ? startCol : startRow;
  const to = clamp(axis === 'row' ? col : row);
  const step = to < from ? -1 : 1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => {
    const at = from + k * step;
    return axis === 'row' ? startRow * size + at : at * size + startCol;
  });
}

const NONE: ReadonlySet<number> = new Set();

/** What a stroke changes on the grid as it is right now: only grains still equal to `from`, never a given. */
export function applyStroke(cells: ArrayLike<number>, locked: ReadonlySet<number> = NONE, stroke: Stroke): Change[] {
  if (stroke.from === stroke.to) return [];
  return [...new Set(stroke.cells)]
    .filter((i) => cells[i] === stroke.from && !locked.has(i))
    .map((i) => ({ i, before: stroke.from, after: stroke.to }));
}

export function withChanges(cells: Uint8Array, changes: readonly Change[]): Uint8Array {
  const next = cells.slice();
  for (const c of changes) next[c.i] = c.after;
  return next;
}

/**
 * Pebbles for the rest of every touched line whose runs now match its clue. `cells` is the grid after the stroke.
 * Lifting pebbles never triggers it: otherwise a pebble on a finished line could not be removed at all.
 */
export function autoPebble(
  cells: Uint8Array, clues: Clues, changes: readonly Change[], axes: readonly Axis[] = ['row', 'col'],
): Change[] {
  const size = clues.rows.length;
  const touched = changes.filter((c) => c.after === 1 || c.before === 1);
  const extra = new Map<number, Change>();
  for (const axis of axes) {
    for (const index of new Set(touched.map((c) => (axis === 'row' ? Math.floor(c.i / size) : c.i % size)))) {
      const at = lineCells(size, axis, index);
      if (!sameRuns(runsOf(at.map((i) => cells[i]!)), clueOf(clues, axis, index))) continue;
      for (const i of at) if (cells[i] === 0) extra.set(i, { i, before: 0, after: 2 });
    }
  }
  return [...extra.values()].sort((a, b) => a.i - b.i);
}

/** One committed stroke: its own changes, then whatever auto-pebble adds. They undo together. */
export function commitStroke(
  cells: Uint8Array, clues: Clues, locked: ReadonlySet<number>, stroke: Stroke,
  opts: { autoPebble: boolean; axes?: readonly Axis[] },
): Change[] {
  const own = applyStroke(cells, locked, stroke);
  if (!own.length || !opts.autoPebble) return own;
  return [...own, ...autoPebble(withChanges(cells, own), clues, own, opts.axes)];
}

/** Undo sets a grain back only if it still holds what the stroke left there. */
export function undoChanges(cells: ArrayLike<number>, changes: readonly Change[]): Change[] {
  return changes.filter((c) => cells[c.i] === c.after).map((c) => ({ i: c.i, before: c.after, after: c.before }));
}

/** Redo is the mirror. */
export function redoChanges(cells: ArrayLike<number>, changes: readonly Change[]): Change[] {
  return changes.filter((c) => cells[c.i] === c.before);
}

/** My strokes of this screen visit. Immutable, so it can live in React state. T is Change here, a coded change on shared grids. */
export interface History<T> { done: readonly T[][]; undone: readonly T[][] }
export const emptyHistory = <T>(): History<T> => ({ done: [], undone: [] });

export function remember<T>(h: History<T>, changes: T[]): History<T> {
  return changes.length ? { done: [...h.done, changes].slice(-UNDO_MAX), undone: [] } : h;
}

export function stepBack<T>(h: History<T>): { history: History<T>; changes: T[] } | null {
  const last = h.done.at(-1);
  return last ? { history: { done: h.done.slice(0, -1), undone: [...h.undone, last] }, changes: last } : null;
}

export function stepForward<T>(h: History<T>): { history: History<T>; changes: T[] } | null {
  const last = h.undone.at(-1);
  return last ? { history: { done: [...h.done, last], undone: h.undone.slice(0, -1) }, changes: last } : null;
}
