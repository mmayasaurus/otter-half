// How a game's LOGICAL coordinate system maps onto a container of any size. Pure maths, so it is
// unit-tested; `GameCanvas` applies it to a real <canvas>.
//
// A game picks a logical size once (say 360 × 640 units) and does all its gameplay maths in those
// units; both phones then behave identically whatever their screen size or pixel density.

import type { Point, Rect } from './math';

/**
 * - 'contain' (default): the whole logical area is visible, centred, with letterbox bars if the
 *   aspect ratios differ.
 * - 'cover': the logical area fills the container; the overflowing edges are cropped.
 * - 'stretch': fills the container exactly, distorting if the aspect ratios differ.
 * - 'width': logical WIDTH is fixed; the logical height grows or shrinks with the container
 *   (portrait games with a fixed playfield width).
 * - 'height': logical HEIGHT is fixed; the logical width follows the container.
 * - 'none': one logical unit = one CSS pixel; the logical size is the container size.
 */
export type FitMode = 'contain' | 'cover' | 'stretch' | 'width' | 'height' | 'none';

export interface Fit {
  /** Logical size the game should use (differs from the requested one in 'width' / 'height' / 'none'). */
  width: number;
  height: number;
  /** CSS pixels per logical unit. Equal except in 'stretch'. */
  scaleX: number;
  scaleY: number;
  /** CSS-pixel position of the logical origin inside the container. */
  offsetX: number;
  offsetY: number;
  /** The part of logical space that is actually visible (extends past 0..width when letterboxed). */
  view: Rect;
}

export function computeFit(cssWidth: number, cssHeight: number, logicalWidth: number, logicalHeight: number, mode: FitMode = 'contain'): Fit {
  const cw = Math.max(1, cssWidth);
  const ch = Math.max(1, cssHeight);
  const lw = Math.max(1, logicalWidth);
  const lh = Math.max(1, logicalHeight);
  let width = lw;
  let height = lh;
  let scaleX: number;
  let scaleY: number;
  switch (mode) {
    case 'cover':
      scaleX = scaleY = Math.max(cw / lw, ch / lh);
      break;
    case 'stretch':
      scaleX = cw / lw;
      scaleY = ch / lh;
      break;
    case 'width':
      scaleX = scaleY = cw / lw;
      height = ch / scaleY;
      break;
    case 'height':
      scaleX = scaleY = ch / lh;
      width = cw / scaleX;
      break;
    case 'none':
      scaleX = scaleY = 1;
      width = cw;
      height = ch;
      break;
    default:
      scaleX = scaleY = Math.min(cw / lw, ch / lh);
      break;
  }
  const offsetX = (cw - width * scaleX) / 2;
  const offsetY = (ch - height * scaleY) / 2;
  return {
    width,
    height,
    scaleX,
    scaleY,
    offsetX,
    offsetY,
    view: { x: -offsetX / scaleX, y: -offsetY / scaleY, w: cw / scaleX, h: ch / scaleY },
  };
}

/** iOS Safari refuses canvases above this many backing pixels. */
export const MAX_CANVAS_AREA = 16_777_216;

/** Backing-store pixels per CSS pixel: the device ratio, capped for performance and the iOS limit. */
export function pickDpr(cssWidth: number, cssHeight: number, deviceRatio: number, maxDpr: number): number {
  const area = Math.max(1, cssWidth * cssHeight);
  const limit = Math.sqrt(MAX_CANVAS_AREA / area);
  return Math.max(0.5, Math.min(deviceRatio > 0 ? deviceRatio : 1, maxDpr > 0 ? maxDpr : 2, limit));
}

/** Container-relative CSS pixel → logical point. */
export function fitToLogical(fit: Fit, cssX: number, cssY: number): Point {
  return { x: (cssX - fit.offsetX) / fit.scaleX, y: (cssY - fit.offsetY) / fit.scaleY };
}

/** Logical point → container-relative CSS pixel. */
export function fitToCss(fit: Fit, x: number, y: number): Point {
  return { x: x * fit.scaleX + fit.offsetX, y: y * fit.scaleY + fit.offsetY };
}
