// Edge arithmetic for the dots-and-boxes grid (spec 4.9). Pure: no React.
import { DEFAULT_WIDTH_PX } from './geometry';
import type { EdgeId } from './types';

export const EDGE_PAD = 20;

export interface Edge { id: EdgeId; dir: 'h' | 'v'; r: number; c: number }

/** Reads an id; null when it is not an edge of this grid. */
export function parseEdge(rows: number, cols: number, id: EdgeId): Edge | null {
  const m = /^([hv]):(\d+):(\d+)$/.exec(id);
  if (!m) return null;
  const dir = m[1] as 'h' | 'v';
  const r = Number(m[2]);
  const c = Number(m[3]);
  const inside = dir === 'h' ? r <= rows && c < cols : r < rows && c <= cols;
  return inside ? { id: `${dir}:${r}:${c}`, dir, r, c } : null;
}

/** Every edge: the horizontal ones, then the vertical ones, row by row. */
export function allEdges(rows: number, cols: number): EdgeId[] {
  const out: EdgeId[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c < cols; c++) out.push(`h:${r}:${c}`);
  for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) out.push(`v:${r}:${c}`);
  return out;
}

/** The one or two boxes an edge closes, as row-major indexes. Empty for an unknown edge. */
export function boxesOfEdge(rows: number, cols: number, id: EdgeId): number[] {
  const e = parseEdge(rows, cols, id);
  if (!e) return [];
  const sides = e.dir === 'h' ? [[e.r - 1, e.c], [e.r, e.c]] : [[e.r, e.c - 1], [e.r, e.c]];
  return sides
    .filter(([r, c]) => (r as number) >= 0 && (r as number) < rows && (c as number) >= 0 && (c as number) < cols)
    .map(([r, c]) => (r as number) * cols + (c as number));
}

/** Top, right, bottom, left. */
export function edgesOfBox(rows: number, cols: number, box: number): [EdgeId, EdgeId, EdgeId, EdgeId] {
  if (!Number.isInteger(box) || box < 0 || box >= rows * cols) throw new RangeError(`edgesOfBox: there is no box ${box}`);
  const r = Math.floor(box / cols);
  const c = box % cols;
  return [`h:${r}:${c}`, `v:${r}:${c + 1}`, `h:${r + 1}:${c}`, `v:${r}:${c}`];
}

/** The two dots an edge joins, in units. */
export function edgeEnds(e: Edge): [x1: number, y1: number, x2: number, y2: number] {
  const x = EDGE_PAD + 100 * e.c;
  const y = EDGE_PAD + 100 * e.r;
  return e.dir === 'h' ? [x, y, x + 100, y] : [x, y, x, y + 100];
}

export function edgeMid(e: Edge): [x: number, y: number] {
  const [x1, y1, x2, y2] = edgeEnds(e);
  return [(x1 + x2) / 2, (y1 + y2) / 2];
}

const BOX_DEAD = 10;
const DOT_DEAD = 8;

/** The edge a point means; null right on a dot, right in a box's middle, and outside the grid. */
export function edgeAt(rows: number, cols: number, x: number, y: number): EdgeId | null {
  if (x < 0 || y < 0 || x > 100 * cols + 2 * EDGE_PAD || y > 100 * rows + 2 * EDGE_PAD) return null;
  const gx = (x - EDGE_PAD) / 100;
  const gy = (y - EDGE_PAD) / 100;
  if (Math.hypot(gx - Math.round(gx), gy - Math.round(gy)) * 100 < DOT_DEAD) return null;
  if (Math.hypot(gx - Math.floor(gx) - 0.5, gy - Math.floor(gy) - 0.5) * 100 < BOX_DEAD) return null;
  let best: EdgeId | null = null;
  let bestD = Infinity;
  const consider = (id: EdgeId): void => {
    const e = parseEdge(rows, cols, id);
    if (!e) return;
    const [mx, my] = edgeMid(e);
    const d = Math.hypot(mx - x, my - y);
    if (d < bestD - 1e-9) {
      best = id;
      bestD = d;
    }
  };
  const c = Math.floor(gx);
  const r = Math.floor(gy);
  for (const rr of [r, r + 1]) for (const cc of [c - 1, c, c + 1]) consider(`h:${rr}:${cc}`);
  for (const rr of [r - 1, r, r + 1]) for (const cc of [c, c + 1]) consider(`v:${rr}:${cc}`);
  return best;
}

/** Side of an edge's diamond in px, rounded down; pass it as `layout.cellPx`. */
export const edgeHitPx = (cols: number, widthPx: number = DEFAULT_WIDTH_PX): number =>
  Math.floor(((widthPx * 100) / (100 * cols + 2 * EDGE_PAD)) * Math.SQRT1_2);

/** 'above row 2, box 3'. The outer bottom and right edges are named from the box they close. */
export function edgeName(rows: number, cols: number, id: EdgeId): string {
  const e = parseEdge(rows, cols, id);
  if (!e) return id;
  if (e.dir === 'h') return e.r < rows ? `above row ${e.r + 1}, box ${e.c + 1}` : `below row ${rows}, box ${e.c + 1}`;
  return e.c < cols ? `left of row ${e.r + 1}, box ${e.c + 1}` : `right of row ${e.r + 1}, box ${cols}`;
}
