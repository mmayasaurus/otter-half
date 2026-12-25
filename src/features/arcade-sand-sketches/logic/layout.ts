// One layout object places both the canvas grid and the DOM gutters (spec 3.3).
import type { Clues } from './clues';

export type ShowAxis = 'both' | 'rows' | 'cols';
export const MIN_CELL = 22;
export const MAX_CELL = 48;
/** The rail that stands in for a hidden axis, and the slim label rail of shared grids. */
const HIDDEN_RAIL = 28;
const LABEL_RAIL = 10;
export const SIDE_MARGIN = 16;

export interface SketchLayout {
  size: number; cell: number;
  /** Clue step and font size, px. */
  step: number; font: number;
  /** Top-left corner of the grid inside the board box. */
  gridX: number; gridY: number;
  gutterW: number; gutterH: number;
  /** Label rail width (0 when there is none). */
  rail: number;
  boardW: number; boardH: number;
  /** A heavier guide line every this many grains. */
  guide: number;
}

export function clueType(size: number): { step: number; font: number } {
  if (size <= 5) return { step: 18, font: 15 };
  if (size <= 8) return { step: 15, font: 13 };
  return { step: 13, font: 11 };
}

export const clueWidth = (n: number, step: number): number => (n >= 10 ? step + 5 : step);

export function sketchLayout(opts: {
  size: number; clues: Clues; width: number; height: number; showAxis?: ShowAxis; labels?: boolean;
}): SketchLayout {
  const { size, clues, showAxis = 'both' } = opts;
  const { step, font } = clueType(size);
  const rail = opts.labels ? LABEL_RAIL : 0;
  const widest = Math.max(step, ...clues.rows.map((clue) => clue.reduce((sum, n) => sum + clueWidth(n, step), 0)));
  const tallest = Math.max(1, ...clues.cols.map((clue) => clue.length));
  const gutterW = showAxis === 'cols' ? HIDDEN_RAIL : widest + 6 + rail;
  const gutterH = showAxis === 'rows' ? HIDDEN_RAIL : tallest * (step + 1) + 6 + rail;
  const fit = Math.floor(Math.min((opts.width - SIDE_MARGIN - gutterW) / size, (opts.height - gutterH) / size, MAX_CELL));
  const cell = Math.max(MIN_CELL, Number.isFinite(fit) ? fit : MIN_CELL);
  return {
    size, cell, step, font, gridX: gutterW, gridY: gutterH, gutterW, gutterH, rail,
    boardW: gutterW + cell * size, boardH: gutterH + cell * size, guide: size === 8 ? 4 : 5,
  };
}

/** The grain under a point of the board box; col and row may be outside the grid while a stroke is captured. */
export function grainAt(l: SketchLayout, x: number, y: number): { col: number; row: number; inside: boolean } {
  const col = Math.floor((x - l.gridX) / l.cell);
  const row = Math.floor((y - l.gridY) / l.cell);
  return { col, row, inside: col >= 0 && row >= 0 && col < l.size && row < l.size };
}
