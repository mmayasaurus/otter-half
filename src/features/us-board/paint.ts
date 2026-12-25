// Putting strokes on a canvas (spec 4.5, 4.10). No React, no state besides what a painter has already drawn.
import { decodePoints } from './codec';
import { PAPER_W, inkColor, inkWidth } from './inks';
import type { PenId, Pt, StrokeRow, WidthId } from './types';

const decoded = new WeakMap<StrokeRow, Pt[]>();
function pointsOf(row: StrokeRow): Pt[] {
  let points = decoded.get(row);
  if (!points) decoded.set(row, (points = decodePoints(row.p)));
  return points;
}

/** The context must already be scaled to paper units. */
export function drawStroke(ctx: CanvasRenderingContext2D, points: readonly Pt[], pen: PenId | 'eraser', w: WidthId): void {
  if (points.length === 0) return;
  const width = inkWidth(pen, w);
  const color = inkColor(pen);
  const first = points[0];
  if (points.length === 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(first.x, first.y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const q = points[i + 1];
    ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

/** Sizes the backing store for a card or sheet of `cssWidth`; true when that wiped the canvas. */
export function fitCanvas(canvas: HTMLCanvasElement, cssWidth: number, minWidth = 0): boolean {
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
  const width = Math.max(minWidth, Math.round(cssWidth * dpr));
  const height = Math.round(width * 1.25);
  if (canvas.width === width && canvas.height === height) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}

export function paperContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / PAPER_W;
  ctx?.setTransform(scale, 0, 0, scale, 0, 0);
  return ctx;
}

export function clearCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(1, 0, 0, 1, 0, 0);
  ctx?.clearRect(0, 0, canvas.width, canvas.height);
}

export function paintAll(canvas: HTMLCanvasElement, strokes: readonly StrokeRow[]): void {
  clearCanvas(canvas);
  const ctx = paperContext(canvas);
  if (ctx) for (const s of strokes) drawStroke(ctx, pointsOf(s), s.pen, s.w);
}

export interface Painter {
  /** Bring the canvas up to date: new strokes on top are simply added, anything else repaints the sheet. */
  sync(strokes: readonly StrokeRow[]): 'none' | 'append' | 'full';
  /** The canvas was resized: paint everything next time. */
  reset(): void;
  has(id: string): boolean;
}

export function createPainter(canvas: HTMLCanvasElement): Painter {
  let painted: string[] | null = null;
  let known = new Set<string>();
  return {
    sync(strokes) {
      const before = painted;
      const prefix = before !== null && before.length <= strokes.length && before.every((id, i) => strokes[i].id === id);
      const fresh = prefix ? strokes.slice(before.length) : strokes;
      if (prefix && fresh.length === 0) return 'none';
      painted = strokes.map((s) => s.id);
      known = new Set(painted);
      if (!prefix) {
        paintAll(canvas, strokes);
        return 'full';
      }
      const ctx = paperContext(canvas);
      if (ctx) for (const s of fresh) drawStroke(ctx, pointsOf(s), s.pen, s.w);
      return 'append';
    },
    reset() {
      painted = null;
    },
    has: (id) => known.has(id),
  };
}
