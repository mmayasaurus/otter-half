// Grid choice, trim and minimum size (spec 4.1). Integers and + - * / only.
import { SCENE_H, SCENE_W } from '../types';
import type { Crop, PictureSource, PieceCount } from '../types';

/** Every cell is this many table units wide. */
export const CW = 100;
export const MIN_CELL_PX = 48;
const MAX_ASPECT = 1.25;
const MIN_ASPECT = 0.8;

export const GRID_CANDIDATES: Readonly<Record<PieceCount, ReadonlyArray<readonly [cols: number, rows: number]>>> = {
  12: [[3, 4], [4, 3], [2, 6], [6, 2]],
  24: [[4, 6], [6, 4], [3, 8], [8, 3]],
  48: [[6, 8], [8, 6], [4, 12], [12, 4]],
  96: [[8, 12], [12, 8], [6, 16], [16, 6]],
};

export interface GridChoice {
  cols: number;
  rows: number;
  crop: Crop;
  /** Cell height in table units. */
  ch: number;
  trimmed: 'none' | 'sides' | 'ends';
}

const clampInt = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function chooseGrid(srcW: number, srcH: number, count: PieceCount): GridChoice {
  let cols = 0;
  let rows = 0;
  let aspect = 1;
  let best = Infinity;
  for (const [c, r] of GRID_CANDIDATES[count]) {
    const ca = (srcW * r) / (srcH * c);
    const cost = Math.max(ca, 1 / ca);
    if (cost < best) {
      best = cost;
      cols = c;
      rows = r;
      aspect = ca;
    }
  }
  const crop: Crop = { x: 0, y: 0, w: srcW, h: srcH };
  let trimmed: GridChoice['trimmed'] = 'none';
  if (aspect > MAX_ASPECT) {
    crop.w = clampInt(Math.round((srcH * MAX_ASPECT * cols) / rows), 1, srcW);
    crop.x = Math.floor((srcW - crop.w) / 2);
    trimmed = 'sides';
  } else if (aspect < MIN_ASPECT) {
    crop.h = clampInt(Math.round((srcW * rows) / (MIN_ASPECT * cols)), 1, srcH);
    crop.y = Math.floor((srcH - crop.h) / 2);
    trimmed = 'ends';
  }
  const ch = clampInt(Math.round((100 * (crop.h * cols)) / (crop.w * rows)), 80, 125);
  return { cols, rows, crop, ch, trimmed };
}

/** Is there enough picture for this many pieces? */
export function bigEnough(choice: GridChoice): boolean {
  return choice.crop.w / choice.cols >= MIN_CELL_PX && choice.crop.h / choice.rows >= MIN_CELL_PX;
}

export function sourceSize(source: PictureSource): { w: number; h: number } {
  return source.kind === 'photo' ? { w: source.w, h: source.h } : { w: SCENE_W, h: SCENE_H };
}

/** Scenes are drawn at any size, so every count is offered for them. */
export function countAllowed(source: PictureSource, count: PieceCount): boolean {
  if (source.kind === 'scene') return true;
  return bigEnough(chooseGrid(source.w, source.h, count));
}
