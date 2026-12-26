// Where everything goes on the play surface, as pure arithmetic: the well, the side column and what fits in it.

import { fitBoard, type BoardLayout } from '@/kits/arcade-board-kit';
import { COLS } from '../rules';

/** 1 dimmed buffer row, 14 visible rows, 1 water-bed row. */
export const LAYOUT_ROWS = 16;
export const MIN_SIDE = 64;
const FRAME = 10;
const GAP = 6;
export const POCKET_MIN = 56;

export interface Box { x: number; y: number; w: number; h: number }

export interface SceneWants {
  previews: number;
  bag: boolean;
  gauge: boolean;
  echo: boolean;
  /** Height kept free at the top of the side column for the partner's pane (duel). */
  pane: number;
  /** The rail of incoming swells runs up the outer edge of the well. */
  rail: boolean;
  /** Side column on the left. */
  mirrored: boolean;
  /** Label size in px, from the root font size. */
  label: number;
}

export interface Scene {
  width: number;
  height: number;
  board: BoardLayout;
  side: Box;
  pane: Box | null;
  /** Null when nothing is shown (a replay). */
  next: Box | null;
  /** Height of one preview slot. */
  slot: number;
  pocket: Box;
  gauge: Box | null;
  bag: Box | null;
  echo: Box | null;
  rail: Box | null;
}

/** Layout row of a screen row: screen row 0 (the bottom of the stack at tide 0) sits just above the water bed. */
export function screenRowY(board: BoardLayout, screenRow: number): number {
  return board.y + (LAYOUT_ROWS - 2 - screenRow) * board.cell;
}

export function layoutScene(width: number, height: number, want: SceneWants): Scene {
  const railW = want.rail ? 14 : 0;
  const sideMax = Math.max(MIN_SIDE, Math.min(112, Math.round(width * 0.24)));
  const area = (side: number): { w: number; h: number } => ({
    w: Math.max(COLS, width - side - railW - FRAME * 2 - GAP - 8), h: Math.max(LAYOUT_ROWS, height - FRAME * 2),
  });
  const fit = (side: number): BoardLayout =>
    fitBoard({ cols: COLS, rows: LAYOUT_ROWS }, area(side), { maxCell: 40, minCell: 8, pad: 0 });
  // The well comes first; the side column takes the width that is left over, up to its maximum.
  const board0 = fit(MIN_SIDE);
  const spare = width - board0.w - railW - FRAME * 2 - GAP - 8;
  const sideW = Math.floor(Math.min(sideMax, Math.max(MIN_SIDE, spare)));

  const total = railW + FRAME * 2 + board0.w + GAP + sideW;
  const start = Math.max(4, Math.floor((width - total) / 2));
  const boardX = want.mirrored ? start + sideW + GAP + FRAME : start + railW + FRAME;
  const boardY = FRAME + Math.max(0, Math.floor((height - FRAME * 2 - board0.h) / 2));
  const board: BoardLayout = { ...board0, x: boardX, y: boardY };
  const side: Box = {
    x: want.mirrored ? start : boardX + board.w + FRAME + GAP,
    y: board.y - FRAME + 2, w: sideW, h: board.h + FRAME * 2 - 4,
  };

  // Fixed parts first, then whatever still fits: gauge, echo, bag tray.
  const label = want.label + 5;
  const slotWant = Math.min(48, Math.max(30, sideW * 0.52));
  const bottom = side.y + side.h;
  let y = side.y;
  let pane: Box | null = null;
  if (want.pane > 0) {
    pane = { x: side.x, y, w: sideW, h: Math.min(want.pane, side.h * 0.42) };
    y += pane.h + GAP;
  }
  const pocketH = Math.max(POCKET_MIN, Math.min(72, sideW * 0.8)) + label;
  const slot = Math.max(24, Math.min(slotWant, (bottom - y - pocketH - GAP - label - 6) / Math.max(1, want.previews)));
  let next: Box | null = null;
  if (want.previews > 0) {
    next = { x: side.x, y, w: sideW, h: label + slot * want.previews + 6 };
    y += next.h + GAP;
  }
  const pocket: Box = { x: side.x, y, w: sideW, h: pocketH };
  y += pocketH + GAP;

  let left = bottom - y;
  const take = (need: number, wanted: boolean): number => {
    if (!wanted || left < need) return 0;
    left -= need + GAP;
    return need;
  };
  const gaugeMin = take(label + 26, want.gauge);
  const echoCell = Math.max(5, Math.min(9, (sideW - 8) / COLS));
  const echoNeed = Math.ceil(echoCell * 15 + 8 + label * 2);
  const echoH = take(echoNeed, want.echo) || (want.echo && left >= 60 + label * 2 ? take(left, true) : 0);
  const bagH = take(label + 66, want.bag);
  let echo: Box | null = null;
  let bag: Box | null = null;
  let gauge: Box | null = null;
  if (echoH) {
    echo = { x: side.x, y, w: sideW, h: echoH };
    y += echoH + GAP;
  }
  if (bagH) {
    bag = { x: side.x, y, w: sideW, h: bagH };
    y += bagH + GAP;
  }
  if (gaugeMin) gauge = { x: side.x, y, w: sideW, h: Math.min(bottom - y, 130) };
  const rail: Box | null = want.rail
    ? { x: want.mirrored ? board.x + board.w + FRAME : board.x - FRAME - railW, y: board.y, w: railW, h: board.h }
    : null;
  return { width, height, board, side, pane, next, slot, pocket, gauge, bag, echo, rail };
}
