// Pure trace logic for TraceGrid: which paths are legal and what each gesture sample does to a path.
import type { TraceMode } from './types';

/** A swipe enters a stone only this close (in pitches) to its centre, so diagonals never clip neighbours. */
export const ENTER_RADIUS = 0.36;
/** Line mode: inside this distance (in cells) of the start nothing is selected but the start. */
export const LINE_DEAD_ZONE = 0.5;
/** Line mode: an established direction survives until the finger is more than this many degrees off it. */
export const LINE_HYSTERESIS_DEG = 30;

/** E, SE, S, SW, W, NW, N, NE as [dx, dy]. */
export const DIRS: readonly (readonly [number, number])[] = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

function inGrid(size: number, cell: number): boolean {
  return Number.isInteger(cell) && cell >= 0 && cell < size * size;
}

/** 8 neighbours; a cell is not adjacent to itself. */
export function isAdjacent(size: number, a: number, b: number): boolean {
  if (a === b || !inGrid(size, a) || !inGrid(size, b)) return false;
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return dr <= 1 && dc <= 1;
}

export function isLegalPath(size: number, mode: TraceMode, path: readonly number[]): boolean {
  if (path.length === 0 || !path.every((c) => inGrid(size, c))) return false;
  if (new Set(path).size !== path.length) return false;
  if (mode === 'adjacent') return path.every((c, i) => i === 0 || isAdjacent(size, path[i - 1], c));
  const line = linePath(size, path[0], path[path.length - 1]);
  return line !== null && line.length === path.length && line.every((c, i) => c === path[i]);
}

/** One adjacent-mode swipe step: append, backtrack or ignore. Returns the same array when nothing changes. */
export function extendPath(size: number, path: readonly number[], cell: number): number[] {
  const same = path as number[];
  if (!inGrid(size, cell)) return same;
  if (path.length === 0) return [cell];
  if (cell === path[path.length - 1]) return same;
  if (path.length > 1 && cell === path[path.length - 2]) return path.slice(0, -1);
  if (path.includes(cell)) return same;
  if (!isAdjacent(size, path[path.length - 1], cell)) return same;
  return [...path, cell];
}

/** Cells from start to end when they share a row, a column or a diagonal; otherwise null. */
export function linePath(size: number, start: number, end: number): number[] | null {
  if (!inGrid(size, start) || !inGrid(size, end)) return null;
  const dr = Math.floor(end / size) - Math.floor(start / size);
  const dc = (end % size) - (start % size);
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const step = Math.sign(dr) * size + Math.sign(dc);
  return Array.from({ length: steps + 1 }, (_, i) => start + i * step);
}

function stepsToEdge(size: number, start: number, dx: number, dy: number): number {
  const row = Math.floor(start / size);
  const col = start % size;
  const h = dx > 0 ? size - 1 - col : dx < 0 ? col : Infinity;
  const v = dy > 0 ? size - 1 - row : dy < 0 ? row : Infinity;
  return Math.min(h, v);
}

function runAlong(size: number, start: number, dir: number, vx: number, vy: number): number[] {
  const [dx, dy] = DIRS[dir];
  const raw = Math.round((vx * dx + vy * dy) / (dx * dx + dy * dy));
  const steps = Math.min(Math.max(0, raw), stepsToEdge(size, start, dx, dy));
  return Array.from({ length: steps + 1 }, (_, i) => start + i * (dy * size + dx));
}

/**
 * Line mode: the straight run nearest to a finger that is (dxCells, dyCells) away from the start cell's centre.
 * `prevDir` keeps an established run (3+ cells) from flickering between directions.
 */
export function snapLine(
  size: number,
  start: number,
  dxCells: number,
  dyCells: number,
  prevDir?: number,
): { path: number[]; dir: number | null } {
  if (Math.hypot(dxCells, dyCells) < LINE_DEAD_ZONE) return { path: [start], dir: null };
  const angle = (Math.atan2(dyCells, dxCells) * 180) / Math.PI;
  if (prevDir !== undefined && DIRS[prevDir]) {
    const off = Math.abs(((angle - prevDir * 45 + 540) % 360) - 180);
    if (off <= LINE_HYSTERESIS_DEG) {
      const kept = runAlong(size, start, prevDir, dxCells, dyCells);
      if (kept.length >= 3) return { path: kept, dir: prevDir };
    }
  }
  const dir = ((Math.round(angle / 45) % 8) + 8) % 8;
  return { path: runAlong(size, start, dir, dxCells, dyCells), dir };
}

/** The cell under a point (grid pixels). With `radius`, only when the point is that close to the cell's centre. */
export function cellAtPoint(size: number, pitch: number, x: number, y: number, radius?: number): number | null {
  const col = Math.floor(x / pitch);
  const row = Math.floor(y / pitch);
  if (col < 0 || row < 0 || col >= size || row >= size) return null;
  if (radius !== undefined && Math.hypot(x - (col + 0.5) * pitch, y - (row + 0.5) * pitch) > radius) return null;
  return row * size + col;
}

/** One tap (or keyboard activation) on a cell. `commit` is the finished path when this tap confirms it. */
export function tapStep(
  size: number,
  mode: TraceMode,
  minCells: number,
  path: readonly number[],
  cell: number,
): { path: number[]; commit: number[] | null; bump: boolean } {
  const keep = (bump: boolean) => ({ path: [...path], commit: null, bump });
  const become = (next: number[]) => ({ path: next, commit: null, bump: false });
  const commit = (done: readonly number[]) => ({ path: [], commit: [...done], bump: false });
  if (!inGrid(size, cell)) return keep(false);
  if (path.length === 0) return become([cell]);
  const last = path[path.length - 1];

  if (mode === 'line') {
    if (path.length > 1) {
      // A swiped run waiting for its confirm tap.
      if (cell === last) return path.length >= minCells ? commit(path) : keep(true);
      return cell === path[0] ? become([]) : become([cell]);
    }
    if (cell === path[0]) return become([]);
    const line = linePath(size, path[0], cell);
    return line && line.length >= minCells ? commit(line) : keep(true);
  }

  if (cell === last) {
    if (path.length >= minCells) return commit(path);
    return path.length === 1 ? become([]) : keep(true);
  }
  const at = path.indexOf(cell);
  if (at >= 0) return become(path.slice(0, at + 1));
  if (isAdjacent(size, last, cell)) return become([...path, cell]);
  return path.length === 1 ? become([cell]) : keep(true);
}

export function pathLetters(cells: readonly string[], path: readonly number[]): string {
  return path.map((c) => cells[c] ?? '').join('');
}
