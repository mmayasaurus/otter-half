// Paths on the grid: where a word can run, which letters are still useful, and the swirled view.
import { gridNeighbours } from '@/kits/word-puzzle-kit';

interface Grid {
  size: 4 | 5;
  cells: readonly string[];
}

/** Every legal path of a word, depth first in cell order; `visit` returns true to stop. */
function eachPath(grid: Grid, word: string, visit: (path: readonly number[]) => boolean): void {
  const path: number[] = [];
  const step = (cell: number, from: number): boolean => {
    const letters = grid.cells[cell];
    if (path.includes(cell) || !word.startsWith(letters, from)) return false;
    path.push(cell);
    const next = from + letters.length;
    let stop = false;
    if (next === word.length) stop = visit(path);
    else for (const n of gridNeighbours(grid.size, cell)) if ((stop = step(n, next))) break;
    path.pop();
    return stop;
  };
  if (!word) return;
  for (let cell = 0; cell < grid.cells.length; cell++) if (step(cell, 0)) return;
}

/** One legal path, or null when the word cannot be traced. */
export function findPath(grid: Grid, word: string): number[] | null {
  let found: number[] | null = null;
  eachPath(grid, word, (path) => {
    found = [...path];
    return true;
  });
  return found;
}

/** Every cell that some legal path of the word runs through. */
export function wordCellMask(grid: Grid, word: string): Set<number> {
  const mask = new Set<number>();
  eachPath(grid, word, (path) => {
    for (const cell of path) mask.add(cell);
    return false;
  });
  return mask;
}

/** Cells no unfound common word can pass through. */
export function dimmedCells(cellCount: number, masks: ReadonlyMap<string, ReadonlySet<number>>, found: ReadonlySet<string>): number[] {
  const live = new Set<number>();
  for (const [word, mask] of masks) if (!found.has(word)) for (const cell of mask) live.add(cell);
  return Array.from({ length: cellCount }, (_, i) => i).filter((i) => !live.has(i));
}

/** Where cell `i` is shown after `turns` clockwise quarter turns. */
export function rotateIndex(size: number, i: number, turns: number): number {
  let row = Math.floor(i / size);
  let col = i % size;
  for (let t = ((turns % 4) + 4) % 4; t > 0; t--) [row, col] = [col, size - 1 - row];
  return row * size + col;
}

/** The original cell behind view position `i`. */
export const unrotateIndex = (size: number, i: number, turns: number): number => rotateIndex(size, i, -turns);

export function rotateCells(size: number, cells: readonly string[], turns: number): string[] {
  return cells.map((_, i) => cells[unrotateIndex(size, i, turns)]);
}
