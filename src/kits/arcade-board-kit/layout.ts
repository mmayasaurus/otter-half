// Board layout and touch mapping. Everything here is device-local presentation: never store a pixel value
// in a document or send one on a channel — send cells.

import { type GridSize } from './grid';
import { shapeSize, type Shape } from './shapes';

export interface BoardLayout {
  /** Top-left of the cell area inside the given area. */
  x: number;
  y: number;
  /** Cell edge (square) or cell width / bubble diameter (hex), integer px. */
  cell: number;
  cols: number;
  rows: number;
  /** Pixel size of the cell area. */
  w: number;
  h: number;
  hex: boolean;
  /** Vertical distance between row tops: `cell` (square) or round(cell * 0.866) (hex). */
  rowPitch: number;
}

const HEX_PITCH = 0.866;

/** Dragged things sit this far above the finger. */
export const DRAG_LIFT_PX = 48;
/** Below this cell size a feature must offer zoom, a magnifier or a cursor mode. */
export const MIN_TOUCH_CELL = 32;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Fit a grid into an area. Defaults: pad 8, maxCell 56, minCell 12, square, centred. */
export function fitBoard(
  size: GridSize,
  area: { w: number; h: number },
  opts?: {
    maxCell?: number;
    minCell?: number;
    pad?: number;
    hex?: boolean;
    align?: 'center' | 'top' | 'bottom';
  },
): BoardLayout {
  const pad = opts?.pad ?? 8;
  const maxCell = opts?.maxCell ?? 56;
  const minCell = Math.min(opts?.minCell ?? 12, maxCell);
  const hex = opts?.hex === true;
  const align = opts?.align ?? 'center';
  const { cols, rows } = size;
  const availW = area.w - 2 * pad;
  const availH = area.h - 2 * pad;

  let cell: number;
  let rowPitch: number;
  let w: number;
  let h: number;
  if (!hex) {
    cell = clamp(Math.floor(Math.min(availW / cols, availH / rows)), minCell, maxCell);
    rowPitch = cell;
    w = cols * cell;
    h = rows * cell;
  } else {
    cell = clamp(
      Math.floor(Math.min(availW / (cols + 0.5), availH / (1 + (rows - 1) * HEX_PITCH))),
      minCell,
      maxCell,
    );
    cell -= cell % 2; // the half-cell shift must be a whole pixel
    const measure = () => {
      rowPitch = Math.round(cell * HEX_PITCH);
      w = cols * cell + cell / 2;
      h = cell + (rows - 1) * rowPitch;
    };
    rowPitch = 0;
    w = 0;
    h = 0;
    measure();
    for (let attempt = 0; attempt < 2 && h > availH && cell - 2 >= minCell; attempt++) {
      cell -= 2;
      measure();
    }
  }

  const x = Math.round((area.w - w) / 2);
  // Measured areas and safe-area pads are often fractional; a board on half pixels has blurred cell edges.
  const y = Math.round(align === 'top' ? pad : align === 'bottom' ? area.h - pad - h : (area.h - h) / 2);
  return { x, y, cell, cols, rows, w, h, hex, rowPitch };
}

/** Square layouts. null when the point is outside the cell area (right and bottom edges are exclusive). */
export function cellAtPoint(layout: BoardLayout, px: number, py: number): { col: number; row: number } | null {
  const col = Math.floor((px - layout.x) / layout.cell);
  const row = Math.floor((py - layout.y) / layout.cell);
  if (!(col >= 0 && row >= 0 && col < layout.cols && row < layout.rows)) return null;
  return { col, row };
}

/** Top-left box of a cell (hex layouts: the row's top, without the odd-row shift). */
export function cellRect(
  layout: BoardLayout,
  col: number,
  row: number,
): { x: number; y: number; w: number; h: number } {
  const pitch = layout.rowPitch || layout.cell;
  return { x: layout.x + col * layout.cell, y: layout.y + row * pitch, w: layout.cell, h: layout.cell };
}

/** Centre of a cell; honours the hex shift of odd rows. */
export function cellCenter(layout: BoardLayout, col: number, row: number): { x: number; y: number } {
  const pitch = layout.rowPitch || layout.cell;
  const shift = layout.hex && (row & 1) === 1 ? layout.cell / 2 : 0;
  return {
    x: layout.x + col * layout.cell + layout.cell / 2 + shift,
    y: layout.y + row * pitch + layout.cell / 2,
  };
}

/** Hex layouts (odd rows shifted right). Nearest cell centre; null when farther than 0.6 * cell from it. */
export function hexCellAtPoint(layout: BoardLayout, px: number, py: number): { col: number; row: number } | null {
  const { cell, cols, rows } = layout;
  const pitch = layout.rowPitch || Math.round(cell * HEX_PITCH);
  const r0 = Math.round((py - layout.y - cell / 2) / pitch);
  let best: { col: number; row: number } | null = null;
  let bestD = Infinity;
  for (let row = r0 - 1; row <= r0 + 1; row++) {
    if (row < 0 || row >= rows) continue;
    const shift = (row & 1) === 1 ? cell / 2 : 0;
    const col = Math.round((px - layout.x - cell / 2 - shift) / cell) + 0; // + 0 turns -0 into 0
    if (col < 0 || col >= cols) continue;
    const cx = layout.x + col * cell + cell / 2 + shift;
    const cy = layout.y + row * pitch + cell / 2;
    const d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d < bestD) {
      // rows are visited in ascending order, so a strict '<' keeps the lowest row on a tie
      bestD = d;
      best = { col, row: row + 0 };
    }
  }
  if (!best || bestD > 0.36 * cell * cell) return null;
  return best;
}

/** 48 for touch and pen (and when unknown), 0 for 'mouse'. */
export function dragLift(pointerType?: string): number {
  return pointerType === 'mouse' ? 0 : DRAG_LIFT_PX;
}

/**
 * Where a dragged shape would land: its box is centred on the finger horizontally and its bottom edge sits
 * dragLift above the finger. May return out-of-bounds cells; gate with fitsAt.
 */
export function liftedAnchor(
  layout: BoardLayout,
  shape: Shape,
  px: number,
  py: number,
  pointerType?: string,
): { col: number; row: number } {
  const { w, h } = shapeSize(shape);
  const lift = dragLift(pointerType);
  const col = Math.round((px - (w * layout.cell) / 2 - layout.x) / layout.cell);
  const row = Math.round((py - lift - h * layout.cell - layout.y) / layout.cell);
  // `+ 0` turns a -0 from Math.round into 0 so the result compares and serialises cleanly.
  return { col: col + 0, row: row + 0 };
}
