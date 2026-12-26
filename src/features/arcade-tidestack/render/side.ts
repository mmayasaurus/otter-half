// The side column: NEXT, the pocket, the bag tray, the tide gauge, the incoming rail and the echo well.

import { drawWater } from '@/kits/arcade-board-kit';
import { COPY } from '../content';
import { BAG_KINDS, TONES, footprint, toneOf, type PieceKind } from '../pieces';
import { COLS } from '../rules';
import type { SwellEntry } from '../swell';
import { screenRowY, type Box, type Scene } from './layout';
import { MINI_ROWS, drawMini } from './mini';
import { drawPlank } from './plank';
import type { Colors, Look, Picture } from './well';

const FEET = new Map<PieceKind, { cells: Array<[number, number]>; w: number; h: number }>();
function foot(kind: PieceKind): { cells: Array<[number, number]>; w: number; h: number } {
  let f = FEET.get(kind);
  if (!f) {
    const cells = footprint(kind);
    let w = 0;
    let h = 0;
    for (const [x, y] of cells) {
      w = Math.max(w, x + 1);
      h = Math.max(h, y + 1);
    }
    f = { cells, w, h };
    FEET.set(kind, f);
  }
  return f;
}

/** A kind drawn centred at (cx, cy). */
export function drawKind(ctx: CanvasRenderingContext2D, kind: PieceKind, cx: number, cy: number, cell: number, alpha = 1): void {
  const f = foot(kind);
  const x0 = cx - (f.w * cell) / 2;
  const y0 = cy + (f.h * cell) / 2;
  const tone = TONES[toneOf(kind)] || 'pale';
  for (let i = 0; i < f.cells.length; i++) {
    drawPlank(ctx, x0 + f.cells[i][0] * cell, y0 - (f.cells[i][1] + 1) * cell, cell, tone, false, alpha);
  }
}

function panel(ctx: CanvasRenderingContext2D, box: Box, c: Colors, title: string, look: Look): number {
  ctx.fillStyle = c.surface;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = c['ink-2'];
  ctx.font = look.font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(title, box.x + box.w / 2, box.y + 4, box.w - 6);
  return box.y + 5 + look.label;
}

function lockIcon(ctx: CanvasRenderingContext2D, x: number, y: number, c: Colors): void {
  ctx.strokeStyle = c['ink-2'];
  ctx.fillStyle = c['ink-2'];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y - 3, 3.5, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - 5.5, y - 3, 11, 9, 2);
  ctx.fill();
}

/** The tray order: the nine shapes, then the pearl. Dealt ones fade. */
function drawBag(ctx: CanvasRenderingContext2D, box: Box, pic: Picture, c: Colors, look: Look): void {
  const top = panel(ctx, box, c, COPY.bag, look);
  const kinds = pic.pearlBag ? 10 : 9;
  const rows = 5;
  const h = (box.y + box.h - top - 5) / rows;
  const cell = Math.min(5, (box.w / 2 - 6) / 4, (h - 2) / 2);
  for (let i = 0; i < kinds; i++) {
    const kind = i < 9 ? BAG_KINDS[i] : 'pearl';
    const left = pic.bagLeft.includes(kind);
    const cx = box.x + box.w * (i % 2 ? 0.72 : 0.28);
    drawKind(ctx, kind, cx, top + h * (Math.floor(i / 2) + 0.5), cell, left ? 1 : 0.22);
  }
}

// Boxes for one frame's arithmetic, filled again each time.
const tube: Box = { x: 0, y: 0, w: 0, h: 0 };
const water: Box = { x: 0, y: 0, w: 0, h: 0 };
const hole: Box = { x: 0, y: 0, w: 0, h: 0 };

function drawGauge(ctx: CanvasRenderingContext2D, box: Box, pic: Picture, c: Colors, look: Look, timeMs: number): void {
  ctx.fillStyle = c.surface;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.stroke();
  const wobble = pic.gaugeWarn && !look.calm ? Math.sin(timeMs / 70) * 1.2 : 0;
  tube.x = box.x + box.w * 0.18 + wobble;
  tube.y = box.y + 7;
  tube.w = 14;
  tube.h = box.h - 14;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tube.x, tube.y, tube.w, tube.h, 7);
  ctx.fillStyle = c['surface-2'];
  ctx.fill();
  ctx.save();
  ctx.clip();
  const fill = Math.max(3, tube.h * pic.gauge);
  water.x = tube.x;
  water.y = tube.y + tube.h - fill;
  water.w = tube.w;
  water.h = fill;
  drawWater(ctx, water, timeMs);
  ctx.restore();
  // The water has drawn paths of its own by now.
  ctx.beginPath();
  ctx.roundRect(tube.x, tube.y, tube.w, tube.h, 7);
  ctx.lineWidth = 2;
  ctx.strokeStyle = pic.gaugeWarn ? c.accent : c['line-strong'];
  ctx.stroke();
  ctx.restore();
  const tx = box.x + box.w * 0.68;
  const ty = box.y + box.h / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (pic.waiting > 0) {
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(tx, ty, look.label * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c['accent-ink'];
    ctx.font = look.fontBig;
    ctx.fillText(`+${pic.waiting}`, tx, ty + 1);
  } else {
    ctx.fillStyle = c.ink;
    ctx.font = look.fontBig;
    ctx.fillText(`${pic.gaugeSeconds}s`, tx, ty + 1);
  }
}

/** Queued swell rows, one chevron each, from the water line upward: solid when they land next, outlined when new. */
export function drawRail(
  ctx: CanvasRenderingContext2D, rail: Box, queue: readonly SwellEntry[], c: Colors, waterY: number, timeMs: number, calm: boolean,
): void {
  const h = 13;
  let y = Math.min(waterY, rail.y + rail.h) - h;
  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    for (let r = 0; r < entry.rows && y > rail.y; r++) {
      const cx = rail.x + rail.w / 2;
      const s = entry.armed && !calm ? 1 + Math.sin(timeMs / 130) * 0.12 : 1;
      ctx.beginPath();
      ctx.moveTo(cx - 6 * s, y + 9);
      ctx.lineTo(cx, y + 2);
      ctx.lineTo(cx + 6 * s, y + 9);
      ctx.lineTo(cx + 6 * s, y + 13);
      ctx.lineTo(cx, y + 6);
      ctx.lineTo(cx - 6 * s, y + 13);
      ctx.closePath();
      if (entry.armed) {
        ctx.fillStyle = c.accent;
        ctx.fill();
      } else {
        ctx.strokeStyle = c.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      y -= h + 1;
    }
  }
}

function drawNext(ctx: CanvasRenderingContext2D, box: Box, slot: number, pic: Picture, c: Colors, look: Look): void {
  const nextTop = panel(ctx, box, c, COPY.next, look);
  const cx = box.x + box.w / 2;
  for (let i = 0; i < pic.nextCount; i++) {
    const kind = pic.next[i];
    if (!kind) break;
    const owner = pic.nextOwners?.[i];
    const dot = owner ? 9 : 0; // room for whose piece it is
    const cell = Math.min((box.w - 14 - dot) / 4, (slot - 8) / 2) * (i === 0 ? 1 : 0.88);
    const cy = nextTop + slot * (i + 0.5);
    drawKind(ctx, kind, cx + dot / 2, cy, cell, i === 0 ? 1 : 0.9);
    if (owner) {
      ctx.beginPath();
      ctx.arc(box.x + 8, cy, 4, 0, Math.PI * 2);
      ctx.fillStyle = owner;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = c['line-strong'];
      ctx.stroke();
    }
  }
}

export function drawSide(ctx: CanvasRenderingContext2D, scene: Scene, pic: Picture, c: Colors, look: Look, timeMs: number): void {
  if (scene.next) drawNext(ctx, scene.next, scene.slot, pic, c, look);

  // Pocket
  const pocketTop = panel(ctx, scene.pocket, c, COPY.pocket, look);
  const box = hole;
  box.x = scene.pocket.x + 6;
  box.y = pocketTop + 1;
  box.w = scene.pocket.w - 12;
  box.h = scene.pocket.y + scene.pocket.h - pocketTop - 7;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 9);
  ctx.fillStyle = c['surface-2'];
  ctx.fill();
  ctx.setLineDash(pic.pocket ? NONE : DASH);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = c['line-strong'];
  ctx.stroke();
  ctx.setLineDash(NONE);
  if (pic.pocket) {
    const cell = Math.min((box.w - 8) / 4, (box.h - 8) / 2.4);
    drawKind(ctx, pic.pocket, box.x + box.w / 2, box.y + box.h / 2, cell, pic.pocketUsed ? 0.35 : 1);
  }
  if (pic.pocketUsed) lockIcon(ctx, box.x + box.w - 10, box.y + box.h - 9, c);

  // Echo
  if (scene.echo && pic.echo) {
    const e = scene.echo;
    ctx.fillStyle = c['ink-2'];
    ctx.font = look.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(pic.echo.label, e.x + e.w / 2, e.y, e.w);
    const room = e.h - (look.label + 5) * 2 - 4;
    const cell = Math.max(3, Math.min(9, (e.w - 8) / COLS, room / MINI_ROWS));
    const y = e.y + look.label + 6;
    ctx.globalAlpha = 0.92;
    drawMini(ctx, e.x + (e.w - cell * COLS) / 2, y, cell, pic.echo, c, pic.echo.color, timeMs);
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.ink;
    ctx.font = look.font;
    ctx.fillText(pic.echo.score, e.x + e.w / 2, y + cell * MINI_ROWS + 5, e.w);
  }

  if (scene.bag) drawBag(ctx, scene.bag, pic, c, look);
  if (scene.gauge) drawGauge(ctx, scene.gauge, pic, c, look, timeMs);
  if (scene.rail && pic.rail) {
    drawRail(ctx, scene.rail, pic.rail, c, screenRowY(scene.board, pic.tide - 1), timeMs, look.calm);
  }
}
const NONE: number[] = [];
const DASH = [4, 4];
