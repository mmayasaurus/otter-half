// Grid arithmetic shared by every board game in the arcade. Pure integer maths: no clock, no screen,
// no randomness. A grid is row-major (index = row * cols + col), row 0 is the TOP row.
// Neighbour orders and the compaction rules are part of the kit's contract — tests pin them.

export interface GridSize {
  cols: number;
  rows: number;
}

/** True when (col, row) is a cell of the grid. Non-integer coordinates are never in bounds. */
export function inBounds(g: GridSize, col: number, row: number): boolean {
  return col >= 0 && row >= 0 && col < g.cols && row < g.rows && Number.isInteger(col) && Number.isInteger(row);
}

/** row * cols + col, or -1 when (col, row) is outside the grid. */
export function cellIndex(g: GridSize, col: number, row: number): number {
  return inBounds(g, col, row) ? row * g.cols + col : -1;
}

/** Inverse of cellIndex. No bounds check. */
export function cellCoord(g: GridSize, index: number): { col: number; row: number } {
  const row = Math.floor(index / g.cols);
  return { col: index - row * g.cols, row };
}

// [dCol, dRow] in contract order.
const D4: ReadonlyArray<readonly [number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
const D8: ReadonlyArray<readonly [number, number]> = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], // N NE E SE S SW W NW
];
// Hex with odd rows shifted right, order E SE SW W NW NE.
const HEX_EVEN: ReadonlyArray<readonly [number, number]> = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]];
const HEX_ODD: ReadonlyArray<readonly [number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];

function around(g: GridSize, index: number, deltas: ReadonlyArray<readonly [number, number]>): number[] {
  const out: number[] = [];
  if (!Number.isInteger(index) || index < 0 || index >= g.cols * g.rows) return out;
  const row = Math.floor(index / g.cols);
  const col = index - row * g.cols;
  for (let i = 0; i < deltas.length; i++) {
    const c = col + deltas[i]![0];
    const r = row + deltas[i]![1];
    if (c >= 0 && r >= 0 && c < g.cols && r < g.rows) out.push(r * g.cols + c);
  }
  return out;
}

/** In-bounds orthogonal neighbours in the fixed order N, E, S, W. */
export function neighbors4(g: GridSize, index: number): number[] {
  return around(g, index, D4);
}

/** In-bounds neighbours in the fixed order N, NE, E, SE, S, SW, W, NW. */
export function neighbors8(g: GridSize, index: number): number[] {
  return around(g, index, D8);
}

/**
 * Hex neighbours for a grid whose ODD rows are shifted right by half a cell.
 * Fixed order E, SE, SW, W, NW, NE; out-of-bounds neighbours are omitted.
 */
export function hexNeighbors(g: GridSize, index: number): number[] {
  const row = Math.floor(index / g.cols);
  return around(g, index, (row & 1) === 1 ? HEX_ODD : HEX_EVEN);
}

type NeighborKind = 4 | 8 | 'hex';
const tables = new Map<string, ReadonlyArray<ReadonlyArray<number>>>();

/** Memoised, frozen adjacency table (one entry per cell) for hot loops. Same orders as the functions. */
export function neighborTable(g: GridSize, kind: NeighborKind): ReadonlyArray<ReadonlyArray<number>> {
  const key = `${g.cols}x${g.rows}:${kind}`;
  let table = tables.get(key);
  if (!table) {
    const fn = kind === 4 ? neighbors4 : kind === 8 ? neighbors8 : hexNeighbors;
    const size: GridSize = { cols: g.cols, rows: g.rows };
    const rows: Array<ReadonlyArray<number>> = [];
    for (let i = 0; i < g.cols * g.rows; i++) rows.push(Object.freeze(fn(size, i)));
    table = Object.freeze(rows);
    tables.set(key, table);
  }
  return table;
}

/**
 * Breadth-first region from one start cell or several. Returns visited indices in visit order
 * (starts first, then by distance). A start that fails `pass` is skipped; no passing start gives [].
 * Iterative; `pass` is called at most once per cell.
 */
export function floodFill(
  g: GridSize,
  start: number | readonly number[],
  pass: (index: number) => boolean,
  neighbors: (g: GridSize, index: number) => number[] = neighbors4,
): number[] {
  const count = g.cols * g.rows;
  const seen = new Uint8Array(count); // 1 = already tested (passed or not)
  const out: number[] = [];
  const starts = typeof start === 'number' ? [start] : start;
  for (let i = 0; i < starts.length; i++) {
    const s = starts[i]!;
    if (!Number.isInteger(s) || s < 0 || s >= count || seen[s]) continue;
    seen[s] = 1;
    if (pass(s)) out.push(s);
  }
  const table =
    neighbors === neighbors4 ? neighborTable(g, 4)
    : neighbors === neighbors8 ? neighborTable(g, 8)
    : neighbors === hexNeighbors ? neighborTable(g, 'hex')
    : null;
  for (let head = 0; head < out.length; head++) {
    const cur = out[head]!;
    const next = table ? table[cur]! : neighbors(g, cur);
    for (let k = 0; k < next.length; k++) {
      const n = next[k]!;
      if (!Number.isInteger(n) || n < 0 || n >= count || seen[n]) continue;
      seen[n] = 1;
      if (pass(n)) out.push(n);
    }
  }
  return out;
}

/** Rows (ascending) in which filled(index) is true for every column. */
export function fullRows(g: GridSize, filled: (index: number) => boolean): number[] {
  const out: number[] = [];
  for (let r = 0; r < g.rows; r++) {
    let full = g.cols > 0;
    for (let c = 0; c < g.cols && full; c++) full = filled(r * g.cols + c);
    if (full) out.push(r);
  }
  return out;
}

/** Columns (ascending) in which filled(index) is true for every row. */
export function fullCols(g: GridSize, filled: (index: number) => boolean): number[] {
  const out: number[] = [];
  for (let c = 0; c < g.cols; c++) {
    let full = g.rows > 0;
    for (let r = 0; r < g.rows && full; r++) full = filled(r * g.cols + c);
    if (full) out.push(c);
  }
  return out;
}

/** Indices of one row, left to right ([] for a row outside the grid). */
export function rowCells(g: GridSize, row: number): number[] {
  const out: number[] = [];
  if (!Number.isInteger(row) || row < 0 || row >= g.rows) return out;
  for (let c = 0; c < g.cols; c++) out.push(row * g.cols + c);
  return out;
}

/** Indices of one column, top to bottom ([] for a column outside the grid). */
export function colCells(g: GridSize, col: number): number[] {
  const out: number[] = [];
  if (!Number.isInteger(col) || col < 0 || col >= g.cols) return out;
  for (let r = 0; r < g.rows; r++) out.push(r * g.cols + col);
  return out;
}

/**
 * Per-column gravity. Non-empty cells sink to the bottom of their column keeping their order; the empty
 * cells of that column rise to the top (they are moved, not recreated). `fixed` cells never move and
 * split their column into independent segments. `falls` lists only non-empty cells that moved, ordered
 * by column ascending, then by `from` row descending (the lowest faller first).
 */
export function compactDown<T>(
  cells: readonly T[],
  g: GridSize,
  isEmpty: (cell: T) => boolean,
  opts?: { fixed?: (cell: T, index: number) => boolean },
): { cells: T[]; falls: Array<{ from: number; to: number }> } {
  const out = cells.slice();
  const falls: Array<{ from: number; to: number }> = [];
  const fixed = opts?.fixed;
  const { cols, rows } = g;
  for (let c = 0; c < cols; c++) {
    let bottom = rows - 1; // bottom row of the segment being settled
    while (bottom >= 0) {
      const bottomIndex = bottom * cols + c;
      if (fixed && fixed(cells[bottomIndex] as T, bottomIndex)) {
        bottom--;
        continue;
      }
      // Find the top of this run of movable cells.
      let top = bottom;
      while (top - 1 >= 0 && !(fixed && fixed(cells[(top - 1) * cols + c] as T, (top - 1) * cols + c))) top--;
      // Walk from the bottom up: non-empties take the lowest free slots in order.
      let write = bottom;
      const empties: number[] = []; // source indices of empties, bottom-up
      for (let r = bottom; r >= top; r--) {
        const from = r * cols + c;
        const cell = cells[from] as T;
        if (isEmpty(cell)) {
          empties.push(from);
        } else {
          const to = write * cols + c;
          out[to] = cell;
          if (to !== from) falls.push({ from, to });
          write--;
        }
      }
      // The empties keep their own top-to-bottom order above the settled cells.
      for (let k = 0; k < empties.length; k++) {
        out[write * cols + c] = cells[empties[k]!] as T;
        write--;
      }
      bottom = top - 1;
    }
  }
  return { cells: out, falls };
}

/**
 * Stacker-style row removal: delete the listed rows, shift every row above them down by the number of
 * removed rows below it, fill the vacated top rows with `empty`. `rows` may be unsorted or repeat; rows
 * outside the grid are ignored. `falls` lists moved cells that are not `=== empty`, by `from` descending.
 */
export function collapseRows<T>(
  cells: readonly T[],
  g: GridSize,
  rows: readonly number[],
  empty: T,
): { cells: T[]; falls: Array<{ from: number; to: number }> } {
  const out = cells.slice();
  const falls: Array<{ from: number; to: number }> = [];
  const gone = new Uint8Array(g.rows);
  let removed = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    if (Number.isInteger(r) && r >= 0 && r < g.rows && !gone[r]) {
      gone[r] = 1;
      removed++;
    }
  }
  if (removed === 0) return { cells: out, falls };
  let write = g.rows - 1;
  for (let r = g.rows - 1; r >= 0; r--) {
    if (gone[r]) continue;
    if (write !== r) {
      for (let c = g.cols - 1; c >= 0; c--) {
        const from = r * g.cols + c;
        const to = write * g.cols + c;
        const cell = cells[from] as T;
        out[to] = cell;
        if (cell !== empty) falls.push({ from, to });
      }
    }
    write--;
  }
  for (let r = write; r >= 0; r--) {
    for (let c = 0; c < g.cols; c++) out[r * g.cols + c] = empty;
  }
  return { cells: out, falls };
}
