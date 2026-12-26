// Board shapes and the arithmetic on them (spec 4.2, 4.3, 4.7). Pure: no React.
import type { Cell, CellId, Geometry } from './types';

const LETTERS = 'abcdefghijklmnopqrs';
/** The board's width on a 360 px phone. */
export const DEFAULT_WIDTH_PX = 328;

const whole = (n: number, min: number, max: number): boolean => Number.isInteger(n) && n >= min && n <= max;

const ORTHOGONAL = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;
const DIAGONAL = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;

export function squareGrid(
  rows: number,
  cols: number,
  o: { on?: 'cells' | 'points'; checkered?: boolean; coords?: boolean; stars?: CellId[]; neighbours?: 'orthogonal' | 'all' } = {},
): Geometry {
  if (!whole(rows, 2, 19) || !whole(cols, 2, 19)) throw new RangeError('squareGrid: rows and cols must be whole numbers from 2 to 19');
  const points = o.on === 'points';
  const width = cols * 100;
  const height = rows * 100;
  const cells: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({
        id: row * cols + col, x: col * 100 + 50, y: row * 100 + 50, r: points ? 46 : 40, w: 100, h: 100,
        shape: points ? 'circle' : 'square', label: `${LETTERS[col]}${rows - row}`,
        ...(o.checkered && !points && (row + col) % 2 === 1 ? { alt: true } : {}),
      });
    }
  }
  const lines: [number, number, number, number][] = [];
  if (points) {
    for (let row = 0; row < rows; row++) lines.push([50, row * 100 + 50, width - 50, row * 100 + 50]);
    for (let col = 0; col < cols; col++) lines.push([col * 100 + 50, 50, col * 100 + 50, height - 50]);
  } else if (!o.checkered) {
    for (let row = 1; row < rows; row++) lines.push([0, row * 100, width, row * 100]);
    for (let col = 1; col < cols; col++) lines.push([col * 100, 0, col * 100, height]);
  }
  const steps = o.neighbours === 'all' ? [...ORTHOGONAL, ...DIAGONAL] : ORTHOGONAL;
  return {
    kind: points ? 'points' : 'cells', width, height, cells, lines, rows, cols,
    ...(o.stars ? { stars: o.stars } : {}),
    ...(o.coords ? { coords: true } : {}),
    neighbours(id) {
      if (!cells[id]) return [];
      const row = Math.floor(id / cols);
      const col = id % cols;
      return steps
        .map(([dr, dc]) => [row + dr, col + dc] as const)
        .filter(([r, c]) => r >= 0 && r < rows && c >= 0 && c < cols)
        .map(([r, c]) => r * cols + c);
    },
  };
}

/** Two rows of houses and two stores. Ids follow the sowing ring: the next pit is always (id + 1) % (2n + 2). */
export function pitBoard(perSide: number): Geometry {
  if (!whole(perSide, 3, 8)) throw new RangeError('pitBoard: perSide must be a whole number from 3 to 8');
  const n = perSide;
  const width = 100 * n + 144;
  const ring = 2 * n + 2;
  const cells: Cell[] = [];
  for (let id = 0; id < ring; id++) {
    const top = id > n;
    if (id % (n + 1) === n) {
      const x = top ? 36 : width - 36;
      cells.push({ id, x, y: 240, r: 28, w: 72, h: 480, shape: 'store', label: 'store', tag: { x, y: top ? 25 : 455 } });
    } else {
      const along = top ? id - n - 1 : id;
      const x = 122 + 100 * (top ? n - 1 - along : along);
      cells.push({ id, x, y: top ? 140 : 340, r: 44, w: 100, h: 240, shape: 'pit', label: `house ${along + 1}`, tag: { x, y: top ? 25 : 455 } });
    }
  }
  return {
    kind: 'pits', width, height: 480, cells,
    neighbours: (id) => (cells[id] ? [(id + 1) % ring, (id + ring - 1) % ring] : []),
  };
}

// ---- lookups -----------------------------------------------------------------------------------------------

const indexes = new WeakMap<Geometry, Map<CellId, Cell>>();
/** The cell with this id. Hand-built geometries may number their cells in any order. */
export function cellOf(g: Geometry, id: CellId): Cell | undefined {
  const direct = g.cells[id];
  if (direct?.id === id) return direct;
  let index = indexes.get(g);
  if (!index) indexes.set(g, (index = new Map(g.cells.map((c) => [c.id, c]))));
  return index.get(id);
}

function gridSize(g: Geometry, who: string): [rows: number, cols: number] {
  if (g.rows === undefined || g.cols === undefined) throw new RangeError(`${who}: this board has no rows and columns`);
  return [g.rows, g.cols];
}

export function at(g: Geometry, row: number, col: number): CellId {
  const [rows, cols] = gridSize(g, 'at');
  if (!whole(row, 0, rows - 1) || !whole(col, 0, cols - 1)) throw new RangeError(`at: row ${row}, column ${col} is off the board`);
  return row * cols + col;
}

export function rowCol(g: Geometry, id: CellId): [row: number, col: number] {
  const [rows, cols] = gridSize(g, 'rowCol');
  if (!whole(id, 0, rows * cols - 1)) throw new RangeError(`rowCol: cell ${id} is off the board`);
  return [Math.floor(id / cols), id % cols];
}

/** A point of the unflipped board as drawn, and back: the mapping is its own inverse. */
export function flipPoint(g: Geometry, x: number, y: number, flip?: boolean): [x: number, y: number] {
  if (!flip) return [x, y];
  return [g.flipMode === 'mirror-y' ? x : g.width - x, g.height - y];
}

/** Where a cell's centre is drawn, in units. Throws RangeError for an unknown cell. */
export function cellCenter(g: Geometry, id: CellId, flip?: boolean): [x: number, y: number] {
  const cell = cellOf(g, id);
  if (!cell) throw new RangeError(`cellCenter: there is no cell ${id}`);
  return flipPoint(g, cell.x, cell.y, flip);
}

export const hitBox = (c: Cell): [w: number, h: number] => [c.w ?? c.r * 2, c.h ?? c.r * 2];

const HEX_REACH = 58;

/** Which cell a point (as drawn, in units) belongs to; null between cells and off the board. */
export function cellAt(g: Geometry, x: number, y: number, flip?: boolean): CellId | null {
  const [px, py] = flipPoint(g, x, y, flip);
  let best: Cell | null = null;
  let bestScore = Infinity;
  for (const c of g.cells) {
    const dx = Math.abs(px - c.x);
    const dy = Math.abs(py - c.y);
    const [w, h] = hitBox(c);
    const score = g.kind === 'hex' ? Math.hypot(dx, dy) / HEX_REACH : Math.max(dx / (w / 2), dy / (h / 2));
    if (score > 1) continue;
    if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && best !== null && c.id < best.id)) {
      best = c;
      bestScore = Math.min(score, bestScore);
    }
  }
  return best?.id ?? null;
}

const ARROWS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

/** The cell an arrow key moves to, as drawn. */
export function cellTowards(g: Geometry, from: CellId, dir: 'up' | 'down' | 'left' | 'right', flip?: boolean): CellId | null {
  const start = cellOf(g, from);
  if (!start) return null;
  const [ux, uy] = ARROWS[dir];
  if (g.rows !== undefined && g.cols !== undefined && g.kind !== 'hex') {
    const s = flip ? -1 : 1;
    const [row, col] = rowCol(g, from);
    const r = row + uy * s;
    const c = col + ux * (g.flipMode === 'mirror-y' ? 1 : s);
    return r >= 0 && r < g.rows && c >= 0 && c < g.cols ? r * g.cols + c : null;
  }
  const [sx, sy] = flipPoint(g, start.x, start.y, flip);
  let best: CellId | null = null;
  let bestScore = Infinity;
  for (const c of g.cells) {
    if (c.id === from) continue;
    const [cx, cy] = flipPoint(g, c.x, c.y, flip);
    const along = (cx - sx) * ux + (cy - sy) * uy;
    // A long cell (a store, a point) counts from the part of it that is level with where we are.
    const [w, h] = hitBox(c);
    const slack = uy ? Math.max(0, w - h) / 2 : Math.max(0, h - w) / 2;
    const aside = Math.max(0, Math.abs((cx - sx) * uy) + Math.abs((cy - sy) * ux) - slack);
    if (along <= 0 || aside > along + 1e-6) continue; // more than 45° away from the arrow
    const score = Math.hypot(along, aside) + 2 * aside;
    if (score < bestScore - 1e-9) {
      best = c.id;
      bestScore = score;
    }
  }
  return best;
}

/** The smallest tap target in px, for `layout.cellPx`. */
export function cellPxAt(g: Geometry, widthPx: number = DEFAULT_WIDTH_PX): number {
  const units = g.cells.reduce((min, c) => Math.min(min, ...hitBox(c)), Infinity);
  return Number.isFinite(units) ? (units * widthPx) / g.width : 0;
}

const samePoint = (a: { x: number; y: number } | undefined, b: { x: number; y: number } | undefined): boolean => a?.x === b?.x && a?.y === b?.y;
const sameList = (a: readonly unknown[] | undefined, b: readonly unknown[] | undefined): boolean => a === b || JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

/** Same board, even if a View builds the object again on every render. */
export function sameGeometry(a: Geometry, b: Geometry): boolean {
  if (a === b) return true;
  return a.kind === b.kind && a.width === b.width && a.height === b.height && a.rows === b.rows && a.cols === b.cols
    && Boolean(a.coords) === Boolean(b.coords) && (a.flipMode ?? 'rotate') === (b.flipMode ?? 'rotate')
    && a.cells.length === b.cells.length
    && a.cells.every((c, i) => {
      const d = b.cells[i];
      return d !== undefined && c.id === d.id && c.x === d.x && c.y === d.y && c.r === d.r && c.w === d.w && c.h === d.h
        && c.shape === d.shape && c.alt === d.alt && c.label === d.label && samePoint(c.tag, d.tag);
    })
    && sameList(a.lines, b.lines) && sameList(a.stars, b.stars) && sameList(a.borders, b.borders);
}
