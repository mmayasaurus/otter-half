// Helpers for this module's tests only: drawing grids as text and a scripted player.

import { CELL_COUNT, COLS, IN } from './rules';
import type { SimState } from './sim';

/** A grid from text rows, TOP row first; '.' is empty, 'P' a pearl cell, anything else tone 1. */
export function grid(...rows: string[]): Uint8Array {
  const cells = new Uint8Array(CELL_COUNT);
  put(cells, rows);
  return cells;
}

export function put(cells: Uint8Array, rows: string[]): void {
  cells.fill(0);
  rows.forEach((line, i) => {
    const row = rows.length - 1 - i;
    for (let col = 0; col < COLS; col++) {
      const ch = line[col];
      cells[row * COLS + col] = ch === '.' ? 0 : ch === 'P' ? 7 : 1;
    }
  });
}

/** A deterministic, slightly silly player: the inputs for a step depend only on the state it sees. */
export function scripted(style: 'dropper' | 'wanderer' | 'tidy'): (s: SimState) => number[] {
  let mix = 7;
  return (s) => {
    if (s.phase !== 'falling' || !s.piece) return [];
    mix = (Math.imul(mix, 1103515245) + 12345 + s.step) >>> 0;
    if (style === 'dropper') return s.sinceSpawn === 20 ? [IN.DROP] : [];
    if (style === 'wanderer') {
      if (s.sinceSpawn % 9 === 0) return [1 + ((mix >>> 8) % 7)];
      return [];
    }
    // tidy: walk towards the lowest column, then drop.
    const heights = new Array<number>(COLS).fill(0);
    for (let i = 0; i < s.cells.length; i++) if (s.cells[i]) heights[i % COLS] = Math.floor(i / COLS) + 1;
    let low = 0;
    for (let c = 1; c < COLS; c++) if (heights[c] < heights[low]) low = c;
    if (s.sinceSpawn === 40) return [IN.DROP];
    if (s.sinceSpawn % 4 !== 0) return [];
    if (s.sinceSpawn === 4 && mix % 3 === 0) return [IN.CW];
    const at = s.piece.x + 1;
    return at < low ? [IN.RIGHT] : at > low ? [IN.LEFT] : [];
  };
}
