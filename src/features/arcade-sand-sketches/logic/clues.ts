// Puzzle definition and clue derivation (spec 4.1). Grain index = row * size + col, row 0 at the top.

/** 0 empty sand, 1 traced, 2 pebbled. */
export type CellState = 0 | 1 | 2;
export type Axis = 'row' | 'col';
export interface Clues { rows: number[][]; cols: number[][] }

/** Lengths of the maximal runs of 1s, in order. Anything but 1 counts as a gap, so a play grid works too. */
export function runsOf(line: ArrayLike<number>): number[] {
  const runs: number[] = [];
  let run = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === 1) run++;
    else if (run) {
      runs.push(run);
      run = 0;
    }
  }
  if (run) runs.push(run);
  return runs;
}

/** Grain indexes of one line: a row left to right, or a column top to bottom. */
export function lineCells(size: number, axis: Axis, index: number): number[] {
  return Array.from({ length: size }, (_, k) => (axis === 'row' ? index * size + k : k * size + index));
}

export function lineOf(grid: ArrayLike<number>, size: number, axis: Axis, index: number): Uint8Array {
  return Uint8Array.from(lineCells(size, axis, index), (i) => grid[i] ?? 0);
}

export function clueOf(clues: Clues, axis: Axis, index: number): number[] {
  return (axis === 'row' ? clues.rows : clues.cols)[index] ?? [];
}

export function cluesOf(mask: ArrayLike<number>, size: number): Clues {
  const all = (axis: Axis): number[][] => Array.from({ length: size }, (_, i) => runsOf(lineOf(mask, size, axis, i)));
  return { rows: all('row'), cols: all('col') };
}

/** `.` is an empty grain, anything else is traced. */
export function maskOfArt(art: readonly string[]): Uint8Array {
  return Uint8Array.from(art.join(''), (ch) => (ch === '.' ? 0 : 1));
}

export function sameRuns(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i]);
}

/** Every line's traced runs equal its clue. Pebbles play no part. */
export function isSolved(cells: ArrayLike<number>, clues: Clues): boolean {
  const size = clues.rows.length;
  const fits = (axis: Axis) => (clue: number[], i: number): boolean => sameRuns(runsOf(lineOf(cells, size, axis, i)), clue);
  return clues.rows.every(fits('row')) && clues.cols.every(fits('col'));
}

export function countTraced(cells: ArrayLike<number>): number {
  let n = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i] === 1) n++;
  return n;
}

/** Grains the finished picture has: the sum of the row clues. */
export function clueTotal(clues: Clues): number {
  return clues.rows.reduce((sum, clue) => sum + clue.reduce((a, b) => a + b, 0), 0);
}

export const colLetter = (index: number): string => String.fromCharCode(65 + index);
export const lineName = (axis: Axis, index: number): string => (axis === 'row' ? `Row ${index + 1}` : `Column ${colLetter(index)}`);
export const clueText = (clue: readonly number[]): string => (clue.length ? clue.join(' ') : '0');
