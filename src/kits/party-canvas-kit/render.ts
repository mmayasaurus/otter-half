// Canvas Kit — one geometry for every surface: pad, live view, replay, thumbnail and PNG all paint through here.
//
// Every function paints in the units of the caller's transform. A Frame says how the 0..1023 page maps into them.
import { LIMITS, PALETTE, PALETTE_DARK, PAPER, Q_MAX, WIDTHS } from './constants';
import type { Polyline } from './geometry';
import type { Drawing, Stroke } from './types';

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type PaperMode = 'light' | 'dark';

/** Where the page sits in the target, and how ink looks there. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  /** the palette for the paper underneath */
  inks: readonly string[];
  /** line width floor, in target units */
  minWidth: number;
  /** extra line width factor (small thumbnails) */
  widthScale: number;
}

export function inksFor(paper: PaperMode): readonly string[] {
  return paper === 'dark' ? PALETTE_DARK : PALETTE;
}

export function makeFrame(
  box: { x: number; y: number; width: number }, aspect: number, paper: PaperMode, minWidth = 1.25, widthScale = 1,
): Frame {
  return {
    x: box.x, y: box.y, width: box.width, height: box.width / aspect, inks: inksFor(paper), minWidth, widthScale,
  };
}

/** Rendered line width in target units. */
export function lineWidthOf(width: number, erase: boolean | undefined, f: Frame): number {
  const units = (WIDTHS[width] ?? WIDTHS[1]) * (erase ? LIMITS.ERASER_SCALE : 1);
  return Math.max(f.minWidth, units * f.widthScale * (f.width / Q_MAX));
}

/** Set colour, width, caps and blend mode for a stroke. Callers restore with `endStyle`. */
export function beginStyle(ctx: Ctx2D, s: Pick<Stroke, 'color' | 'width' | 'erase'>, f: Frame): void {
  ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
  const ink = f.inks[s.color] ?? f.inks[0];
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = lineWidthOf(s.width, s.erase, f);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}
export function endStyle(ctx: Ctx2D): void {
  ctx.globalCompositeOperation = 'source-over';
}

const px = (f: Frame, x: number): number => f.x + (x / Q_MAX) * f.width;
const py = (f: Frame, y: number): number => f.y + (y / Q_MAX) * f.height;

function dot(ctx: Ctx2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.fill();
}

/** A whole stroke: a dot, a line, or the smoothed curve through its midpoints. */
export function renderStroke(ctx: Ctx2D, s: Stroke, f: Frame): void {
  const p = s.pts;
  const n = Math.floor(p.length / 3);
  if (n === 0) return;
  beginStyle(ctx, s, f);
  if (n === 1) {
    dot(ctx, px(f, p[0]), py(f, p[1]));
  } else {
    ctx.beginPath();
    ctx.moveTo(px(f, p[0]), py(f, p[1]));
    for (let i = 1; i < n; i++) {
      const ax = p[i * 3 - 3];
      const ay = p[i * 3 - 2];
      const mx = px(f, (ax + p[i * 3]) / 2);
      const my = py(f, (ay + p[i * 3 + 1]) / 2);
      if (i === 1) ctx.lineTo(mx, my);
      else ctx.quadraticCurveTo(px(f, ax), py(f, ay), mx, my);
    }
    ctx.lineTo(px(f, p[n * 3 - 3]), py(f, p[n * 3 - 2]));
    ctx.stroke();
  }
  endStyle(ctx);
}

/**
 * The settled ink point `i` adds to a stroke being drawn: the dot, the first half segment, then one quadratic per
 * point. Painted for i = 0..n-1 and followed by `renderTail`, it is exactly what `renderStroke` paints.
 */
export function renderPoint(ctx: Ctx2D, s: Stroke, i: number, f: Frame): void {
  const p = s.pts;
  beginStyle(ctx, s, f);
  if (i === 0) {
    dot(ctx, px(f, p[0]), py(f, p[1]));
  } else {
    const ax = p[i * 3 - 3];
    const ay = p[i * 3 - 2];
    const mx = px(f, (ax + p[i * 3]) / 2);
    const my = py(f, (ay + p[i * 3 + 1]) / 2);
    ctx.beginPath();
    if (i === 1) {
      ctx.moveTo(px(f, ax), py(f, ay));
      ctx.lineTo(mx, my);
    } else {
      ctx.moveTo(px(f, (p[i * 3 - 6] + ax) / 2), py(f, (p[i * 3 - 5] + ay) / 2));
      ctx.quadraticCurveTo(px(f, ax), py(f, ay), mx, my);
    }
    ctx.stroke();
  }
  endStyle(ctx);
}

/** The straight bit from the last midpoint to the newest point. It moves with every new point, until the end. */
export function renderTail(ctx: Ctx2D, s: Stroke, f: Frame): void {
  const p = s.pts;
  const n = Math.floor(p.length / 3);
  if (n < 2) return;
  const x = p[n * 3 - 3];
  const y = p[n * 3 - 2];
  beginStyle(ctx, s, f);
  ctx.beginPath();
  ctx.moveTo(px(f, (p[n * 3 - 6] + x) / 2), py(f, (p[n * 3 - 5] + y) / 2));
  ctx.lineTo(px(f, x), py(f, y));
  ctx.stroke();
  endStyle(ctx);
}

/**
 * Samples from..to-1 of a flattened stroke, joined to the sample before them, plus an optional end point inside
 * the next segment. Used wherever ink appears over time.
 */
export function renderSamples(
  ctx: Ctx2D, s: Pick<Stroke, 'color' | 'width' | 'erase'>, line: Polyline, from: number, to: number, f: Frame,
  end?: { x: number; y: number } | null,
): void {
  if (to <= 0 || (to <= from && !end)) return;
  beginStyle(ctx, s, f);
  if (from <= 0) dot(ctx, px(f, line[0]), py(f, line[1]));
  const start = Math.max(0, from - 1);
  if (to - start > 1 || end) {
    ctx.beginPath();
    ctx.moveTo(px(f, line[start * 3]), py(f, line[start * 3 + 1]));
    for (let i = start + 1; i < to; i++) ctx.lineTo(px(f, line[i * 3]), py(f, line[i * 3 + 1]));
    if (end) ctx.lineTo(px(f, end.x), py(f, end.y));
    ctx.stroke();
  }
  endStyle(ctx);
}

/** A detached canvas for compositing, off screen where the browser has OffscreenCanvas. */
export function scratchCanvas(width: number, height: number): { canvas: OffscreenCanvas | HTMLCanvasElement; ctx: Ctx2D } {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot create a 2D canvas');
  return { canvas, ctx };
}

/**
 * Paint a drawing into a rectangle of the caller's own 2D context (collages). The caller's transform applies.
 * Ink goes through a scratch layer first, so an eraser stroke shows paper and never eats the caller's picture.
 */
export function renderDrawing(
  ctx: Ctx2D, d: Drawing, box: { x: number; y: number; width: number },
  opts?: { paper?: 'light' | 'dark' | 'transparent' },
): void {
  const paper = opts?.paper ?? 'light';
  const height = box.width / d.aspect;
  if (!(box.width > 0)) return;
  // Match the caller's zoom so the scratch layer is neither blurry nor needlessly large.
  const m = ctx.getTransform();
  const zoom = Math.min(4096 / Math.max(box.width, height), Math.max(0.1, Math.hypot(m.a, m.b)));
  const layer = scratchCanvas(box.width * zoom, height * zoom);
  layer.ctx.setTransform(layer.canvas.width / box.width, 0, 0, layer.canvas.height / height, 0, 0);
  const frame = makeFrame({ x: 0, y: 0, width: box.width }, d.aspect, paper === 'dark' ? 'dark' : 'light', 1.25 / zoom);
  for (const s of d.strokes) renderStroke(layer.ctx, s, frame);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  if (paper !== 'transparent') {
    ctx.fillStyle = PAPER[paper];
    ctx.fillRect(box.x, box.y, box.width, height);
  }
  ctx.drawImage(layer.canvas, box.x, box.y, box.width, height);
  ctx.restore();
}
