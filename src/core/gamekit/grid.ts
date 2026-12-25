// 2D grid helpers for board and puzzle games. A grid is plain JSON-safe data (row-major `cells`),
// so it can live in a synced document and be compared in unit tests. Everything here is pure and
// integer-only: safe to use inside synced game rules.

import type { Point } from './math';

export interface Grid<T> {
  w: number;
  h: number;
  /** Row-major: the cell at (x, y) is `cells[y * w + x]`. */
  cells: T[];
}

export type Adjacency = 4 | 8;

/** Create a `w` × `h` grid filled with a value or with `fill(x, y)`. */
export function makeGrid<T>(w: number, h: number, fill: T | ((x: number, y: number) => T)): Grid<T> {
  const cells: T[] = new Array(Math.max(0, w * h));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      cells[y * w + x] = typeof fill === 'function' ? (fill as (x: number, y: number) => T)(x, y) : fill;
    }
  }
  return { w, h, cells };
}

/** Is (x, y) a cell of the grid? */
export function inBounds(grid: { w: number; h: number }, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < grid.w && y < grid.h && Number.isInteger(x) && Number.isInteger(y);
}

/** The cell at (x, y), or `undefined` outside the grid. */
export function gridGet<T>(grid: Grid<T>, x: number, y: number): T | undefined {
  return inBounds(grid, x, y) ? grid.cells[y * grid.w + x] : undefined;
}

/** Set a cell IN PLACE (ignored outside the grid). Returns the same grid. */
export function gridSet<T>(grid: Grid<T>, x: number, y: number, value: T): Grid<T> {
  if (inBounds(grid, x, y)) grid.cells[y * grid.w + x] = value;
  return grid;
}

/** A copy with one cell changed — for reducers that must not mutate their input. */
export function gridWith<T>(grid: Grid<T>, x: number, y: number, value: T): Grid<T> {
  if (!inBounds(grid, x, y)) return grid;
  const cells = grid.cells.slice();
  cells[y * grid.w + x] = value;
  return { w: grid.w, h: grid.h, cells };
}

/** A shallow copy (cells are copied, cell values are shared). */
export function cloneGrid<T>(grid: Grid<T>): Grid<T> {
  return { w: grid.w, h: grid.h, cells: grid.cells.slice() };
}

/** A new grid with every cell transformed. */
export function mapGrid<T, U>(grid: Grid<T>, fn: (value: T, x: number, y: number) => U): Grid<U> {
  const cells: U[] = new Array(grid.cells.length);
  for (let i = 0; i < cells.length; i++) cells[i] = fn(grid.cells[i]!, i % grid.w, Math.floor(i / grid.w));
  return { w: grid.w, h: grid.h, cells };
}

/** Visit every cell, row by row. */
export function forEachCell<T>(grid: Grid<T>, fn: (value: T, x: number, y: number) => void): void {
  for (let i = 0; i < grid.cells.length; i++) fn(grid.cells[i]!, i % grid.w, Math.floor(i / grid.w));
}

/** Cell index of (x, y) — `cells[toIndex(grid, x, y)]`. */
export function toIndex(grid: { w: number }, x: number, y: number): number {
  return y * grid.w + x;
}

/** Coordinates of a cell index. */
export function fromIndex(grid: { w: number }, index: number): Point {
  return { x: index % grid.w, y: Math.floor(index / grid.w) };
}

const ORTHOGONAL: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const SURROUNDING: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

/**
 * In-bounds neighbours of (x, y), clockwise from "up". `mode` 4 = edge neighbours (default),
 * 8 = also diagonals.
 */
export function neighbours(grid: { w: number; h: number }, x: number, y: number, mode: Adjacency = 4): Point[] {
  const offsets = mode === 8 ? SURROUNDING : ORTHOGONAL;
  const out: Point[] = [];
  for (const [dx, dy] of offsets) {
    const nx = x + dx;
    const ny = y + dy;
    if (inBounds(grid, nx, ny)) out.push({ x: nx, y: ny });
  }
  return out;
}

/**
 * The connected region containing (x, y): every cell reachable through neighbours for which
 * `same(cell, startCell)` holds (default: strict equality). Returned in breadth-first order,
 * starting cell first; empty when (x, y) is outside the grid.
 */
export function floodFill<T>(
  grid: Grid<T>,
  x: number,
  y: number,
  same: (cell: T, start: T, cx: number, cy: number) => boolean = (cell, start) => cell === start,
  mode: Adjacency = 4,
): Point[] {
  if (!inBounds(grid, x, y)) return [];
  const { w, h, cells } = grid;
  const offsets = mode === 8 ? SURROUNDING : ORTHOGONAL;
  const start = cells[y * w + x]!;
  const seen = new Uint8Array(w * h);
  const queue: number[] = [y * w + x];
  seen[y * w + x] = 1;
  const out: Point[] = [];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!;
    const cx = i % w;
    const cy = (i - cx) / w;
    out.push({ x: cx, y: cy });
    for (const [dx, dy] of offsets) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (seen[ni]) continue;
      if (!same(cells[ni]!, start, nx, ny)) continue;
      seen[ni] = 1;
      queue.push(ni);
    }
  }
  return out;
}

export type RunDirection = 'h' | 'v' | 'd' | 'a';

export interface Run<T> {
  /** The value shared by the run (the first cell's value when a custom `same` is used). */
  value: T;
  /** 'h' → right, 'v' → down, 'd' → down-right diagonal, 'a' → down-left (anti-)diagonal. */
  dir: RunDirection;
  /** Cells in order along the direction. */
  cells: Point[];
}

export interface FindRunsOptions<T> {
  /** Minimum run length. Default 3. */
  min?: number;
  /** Which directions to scan. Default `['h', 'v']`; pass `'all'` to include both diagonals. */
  dirs?: 'all' | readonly RunDirection[];
  /** Cells for which this returns true never belong to a run. Default: `null`, `undefined`, 0, ''. */
  empty?: (cell: T) => boolean;
  /** Do two neighbouring cells belong together? Default strict equality. */
  same?: (a: T, b: T) => boolean;
}

const RUN_STEP: Record<RunDirection, readonly [number, number]> = {
  h: [1, 0],
  v: [0, 1],
  d: [1, 1],
  a: [-1, 1],
};

function defaultEmpty(cell: unknown): boolean {
  return cell === null || cell === undefined || cell === 0 || cell === '';
}

/**
 * Every maximal straight run of `min` or more matching cells — the line finder behind
 * "three in a row" puzzles and "four in a row" wins. A run of five is reported once (as five
 * cells), not as overlapping threes. Order: by direction as listed, then by starting cell.
 */
export function findRuns<T>(grid: Grid<T>, options: FindRunsOptions<T> = {}): Run<T>[] {
  const min = Math.max(1, options.min ?? 3);
  const dirs: readonly RunDirection[] = options.dirs === 'all' ? ['h', 'v', 'd', 'a'] : (options.dirs ?? ['h', 'v']);
  const empty = options.empty ?? defaultEmpty;
  const same = options.same ?? ((a: T, b: T) => a === b);
  const { w, h, cells } = grid;
  const runs: Run<T>[] = [];
  for (const dir of dirs) {
    const [dx, dy] = RUN_STEP[dir];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const value = cells[y * w + x]!;
        if (empty(value)) continue;
        // Only start at the first cell of a run: the previous cell must not continue it.
        const px = x - dx;
        const py = y - dy;
        if (px >= 0 && py >= 0 && px < w && py < h) {
          const prev = cells[py * w + px]!;
          if (!empty(prev) && same(prev, value)) continue;
        }
        const run: Point[] = [{ x, y }];
        let nx = x + dx;
        let ny = y + dy;
        while (nx >= 0 && ny >= 0 && nx < w && ny < h) {
          const next = cells[ny * w + nx]!;
          if (empty(next) || !same(cells[(ny - dy) * w + (nx - dx)]!, next)) break;
          run.push({ x: nx, y: ny });
          nx += dx;
          ny += dy;
        }
        if (run.length >= min) runs.push({ value, dir, cells: run });
      }
    }
  }
  return runs;
}

/**
 * Match groups for match-3 style games: runs (see `findRuns`) that share a cell are merged, so an
 * L or T shape comes back as one group with each cell listed once. Cells are sorted row by row.
 */
export function findMatches<T>(grid: Grid<T>, options: FindRunsOptions<T> = {}): Array<{ value: T; cells: Point[] }> {
  const runs = findRuns(grid, options);
  const { w } = grid;
  const parent = new Map<number, number>();
  const find = (i: number): number => {
    let root = i;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cur = i;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const valueOf = new Map<number, T>();
  for (const run of runs) {
    const first = run.cells[0]!.y * w + run.cells[0]!.x;
    for (const cell of run.cells) {
      const i = cell.y * w + cell.x;
      if (!parent.has(i)) parent.set(i, i);
    }
    const root = find(first);
    if (!valueOf.has(root)) valueOf.set(root, run.value);
    for (const cell of run.cells) {
      const other = find(cell.y * w + cell.x);
      if (other !== root) {
        parent.set(other, root);
      }
    }
  }
  const groups = new Map<number, number[]>();
  for (const i of parent.keys()) {
    const root = find(i);
    const list = groups.get(root);
    if (list) list.push(i);
    else groups.set(root, [i]);
  }
  const out: Array<{ value: T; cells: Point[] }> = [];
  for (const [root, list] of groups) {
    list.sort((p, q) => p - q);
    out.push({
      value: valueOf.get(root) ?? grid.cells[list[0]!]!,
      cells: list.map((i) => ({ x: i % w, y: Math.floor(i / w) })),
    });
  }
  out.sort((p, q) => p.cells[0]!.y * w + p.cells[0]!.x - (q.cells[0]!.y * w + q.cells[0]!.x));
  return out;
}

/**
 * The cells on the straight line from (x0, y0) to (x1, y1), both ends included (Bresenham,
 * integer-only). Useful for line of sight, swipes across cells, and drawing on tile maps.
 */
export function gridLine(x0: number, y0: number, x1: number, y1: number): Point[] {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const ex = Math.round(x1);
  const ey = Math.round(y1);
  const dx = Math.abs(ex - x);
  const dy = -Math.abs(ey - y);
  const sx = x < ex ? 1 : -1;
  const sy = y < ey ? 1 : -1;
  let err = dx + dy;
  const out: Point[] = [];
  for (;;) {
    out.push({ x, y });
    if (x === ex && y === ey) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return out;
}

export interface GravityMove {
  x: number;
  fromY: number;
  toY: number;
}

/**
 * Let cells fall straight down into empty space, column by column (IN PLACE). Emptied cells are
 * set to `emptyValue`. Returns the moves that happened, top-most first per column, so the renderer
 * can animate them.
 */
export function applyGravity<T>(
  grid: Grid<T>,
  emptyValue: T,
  empty: (cell: T) => boolean = (cell) => cell === emptyValue,
): GravityMove[] {
  const { w, h, cells } = grid;
  const moves: GravityMove[] = [];
  for (let x = 0; x < w; x++) {
    let write = h - 1;
    const column: GravityMove[] = [];
    for (let y = h - 1; y >= 0; y--) {
      const value = cells[y * w + x]!;
      if (empty(value)) continue;
      if (write !== y) {
        cells[write * w + x] = value;
        cells[y * w + x] = emptyValue;
        column.push({ x, fromY: y, toY: write });
      }
      write--;
    }
    for (let i = column.length - 1; i >= 0; i--) moves.push(column[i]!);
  }
  return moves;
}
