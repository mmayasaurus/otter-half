// The shared mosaic (spec 4.8): which pane, which cell, and the hand-cut shape of every tile. Pure, and the
// same on both phones for the same documents.
import { rng } from '@/core/gamekit';
import type { ThanksView } from '@/kits/us-common-kit';
import { PANES } from './content/panes';

export interface PaneTemplate {
  id: string;
  title: string;
  /** Equal-length rows, top first: '#' a cell, '.' a gap. */
  rows: readonly string[];
}
export type Cell = readonly [col: number, row: number];
export type Point = readonly [x: number, y: number];

export const CELL = 10;
export const PANE_MARGIN = 3;
export const MAX_COLS = 8;
export const MAX_ROWS = 9;
export const VERTEX_JITTER = 2.2;
export const GROUT = 0.6;
export const CHIP_SCALE = 0.55;
/** After the twelfth pane the sequence goes round from the fourth. */
const LOOP_FROM = 3;

/** Every piece that has been turned over, in the order it was. */
export const orderOf = (all: readonly ThanksView[]): ThanksView[] =>
  all.filter((t) => t.openedAt).sort((a, b) => (a.openedAt ?? 0) - (b.openedAt ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export const paneFor = (k: number): PaneTemplate =>
  k < PANES.length ? PANES[k] : PANES[LOOP_FROM + ((k - PANES.length) % (PANES.length - LOOP_FROM))];

const fills = new WeakMap<PaneTemplate, Cell[]>();

/** Cells in the order they fill: from the bottom row up, left to right, then right to left, like a rising tide. */
export function fillOrder(t: PaneTemplate): Cell[] {
  let cells = fills.get(t);
  if (cells) return cells;
  cells = [];
  for (let up = 0; up < t.rows.length; up++) {
    const row = t.rows.length - 1 - up;
    const line = [...t.rows[row]].flatMap((ch, col) => (ch === '#' ? [col] : []));
    if (up % 2 === 1) line.reverse();
    for (const col of line) cells.push([col, row]);
  }
  fills.set(t, cells);
  return cells;
}

export const capacityOf = (t: PaneTemplate): number => fillOrder(t).length;

/** The pane and the place in its fill order for the i-th piece of the mosaic. */
export function locate(i: number): { pane: number; cell: number } {
  let pane = 0;
  let rest = i;
  for (let cap = capacityOf(paneFor(0)); rest >= cap; cap = capacityOf(paneFor(pane))) {
    rest -= cap;
    pane += 1;
  }
  return { pane, cell: rest };
}

export interface PaneView {
  k: number;
  template: PaneTemplate;
  pieces: ThanksView[];
  full: boolean;
}

/** Every pane that has glass in it, plus the one in progress (which may still be empty). Pane 0 first. */
export function panesOf(ordered: readonly ThanksView[]): PaneView[] {
  const out: PaneView[] = [];
  let from = 0;
  for (let k = 0; ; k++) {
    const template = paneFor(k);
    const cap = capacityOf(template);
    const pieces = ordered.slice(from, from + cap);
    const full = pieces.length === cap;
    out.push({ k, template, pieces, full });
    if (!full) return out;
    from += cap;
  }
}

/** A grid corner, nudged so the tiles look cut by hand. Neighbours share corners, so they still fit. */
export function vertexOf(t: Pick<PaneTemplate, 'id'>, vx: number, vy: number): Point {
  const dice = rng(`${t.id}:${vx}:${vy}`);
  const dx = dice.range(-VERTEX_JITTER, VERTEX_JITTER);
  const dy = dice.range(-VERTEX_JITTER, VERTEX_JITTER);
  return [vx * CELL + dx, vy * CELL + dy];
}

export const cellQuad = (t: Pick<PaneTemplate, 'id'>, [c, r]: Cell): Point[] =>
  [vertexOf(t, c, r), vertexOf(t, c + 1, r), vertexOf(t, c + 1, r + 1), vertexOf(t, c, r + 1)];

export const centroid = (pts: readonly Point[]): Point =>
  [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

export const scaleTo = (pts: readonly Point[], [cx, cy]: Point, k: number): Point[] =>
  pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const);

/** The tile itself: its corners drawn in by the width of the grout. */
export function cellShape(t: Pick<PaneTemplate, 'id'>, cell: Cell): Point[] {
  const quad = cellQuad(t, cell);
  const [cx, cy] = centroid(quad);
  return quad.map(([x, y]) => {
    const d = Math.hypot(cx - x, cy - y) || 1;
    return [x + ((cx - x) / d) * GROUT, y + ((cy - y) / d) * GROUT] as const;
  });
}

/** The highlight: the first three corners drawn halfway toward the first. */
export const facetOf = (shape: readonly Point[]): Point[] => scaleTo(shape.slice(0, 3), shape[0], 0.5);

export const viewBoxOf = (t: PaneTemplate): { x: number; y: number; w: number; h: number } =>
  ({ x: -PANE_MARGIN, y: -PANE_MARGIN, w: t.rows[0].length * CELL + PANE_MARGIN * 2, h: t.rows.length * CELL + PANE_MARGIN * 2 });

/** The filled cell nearest to a point in pane units, or -1 when none is within `reach`. */
export function nearestCell(t: PaneTemplate, filled: number, [x, y]: Point, reach: number): number {
  let best = -1;
  let bestD = reach;
  const cells = fillOrder(t);
  for (let i = 0; i < Math.min(filled, cells.length); i++) {
    const [cx, cy] = centroid(cellQuad(t, cells[i]));
    const d = Math.hypot(cx - x, cy - y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}

/** Everything wrong with a template; an empty list means it can ship. */
export function validateTemplate(t: PaneTemplate): string[] {
  const wrong: string[] = [];
  if (!t.rows.length || t.rows.length > MAX_ROWS) wrong.push('row count');
  const width = t.rows[0]?.length ?? 0;
  if (!width || width > MAX_COLS) wrong.push('width');
  if (t.rows.some((r) => r.length !== width)) wrong.push('uneven rows');
  if (t.rows.some((r) => /[^#.]/.test(r))) wrong.push('unknown mark');
  const cells = t.rows.flatMap((r, y) => [...r].flatMap((ch, x) => (ch === '#' ? [`${x},${y}`] : [])));
  if (!cells.length) return [...wrong, 'empty'];
  const left = new Set(cells);
  const queue = [cells[0]];
  left.delete(cells[0]);
  while (queue.length) {
    const [x, y] = (queue.pop() as string).split(',').map(Number);
    for (const near of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (left.delete(near)) queue.push(near);
  }
  if (left.size) wrong.push('not connected');
  return wrong;
}
