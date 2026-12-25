// Everything drawn on the sand: grains, grooves, pebbles, givens, ripples, ghosts and the reveal (spec 3.3).
import type { SandTones } from './palette';

type Ctx = CanvasRenderingContext2D;

/** A cheap fixed speckle: the same grains of dark sand every time a cell is drawn. */
const SPECKS = [[0.22, 0.3], [0.68, 0.18], [0.45, 0.62], [0.82, 0.74], [0.15, 0.82], [0.58, 0.88], [0.36, 0.12]] as const;

export function drawSand(ctx: Ctx, size: number, cell: number, guide: number, t: SandTones): void {
  const side = size * cell;
  ctx.fillStyle = t.sand;
  ctx.fillRect(0, 0, side, side);
  ctx.fillStyle = t.speck;
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) * cell;
    const y = Math.floor(i / size) * cell;
    for (let k = 0; k < 3; k++) {
      const [sx, sy] = SPECKS[(i * 5 + k * 3) % SPECKS.length]!;
      ctx.fillRect(x + sx * cell, y + sy * cell, 1.2, 1.2);
    }
  }
  ctx.fillStyle = t.line;
  for (let k = 1; k < size; k++) {
    ctx.fillRect(k * cell - 0.5, 0, 1, side);
    ctx.fillRect(0, k * cell - 0.5, side, 1);
  }
  ctx.fillStyle = t.guide;
  for (let k = guide; k < size; k += guide) {
    ctx.fillRect(k * cell - 1, 0, 2, side);
    ctx.fillRect(0, k * cell - 1, side, 2);
  }
}

function round(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** `grow` runs 0 to 1 while the groove is being drawn. */
export function drawGroove(ctx: Ctx, x: number, y: number, cell: number, t: SandTones, grow = 1): void {
  const pad = Math.max(1.5, cell * 0.07);
  const w = (cell - pad * 2) * grow;
  const off = (cell - w) / 2;
  ctx.fillStyle = t.groove;
  round(ctx, x + off, y + off, w, w, cell * 0.22);
  ctx.fill();
  ctx.fillStyle = t.grooveDeep;
  round(ctx, x + off + w * 0.12, y + off + w * 0.12, w * 0.76, w * 0.3, cell * 0.14);
  ctx.fill();
  ctx.strokeStyle = t.grooveRim;
  ctx.lineWidth = 1;
  round(ctx, x + off + 0.5, y + off + 0.5, Math.max(0, w - 1), Math.max(0, w - 1), cell * 0.2);
  ctx.stroke();
}

export function drawPebble(ctx: Ctx, x: number, y: number, cell: number, t: SandTones, pop = 1): void {
  const cx = x + cell / 2;
  const cy = y + cell / 2;
  const r = cell * 0.17 * pop;
  ctx.fillStyle = t.pebbleShade;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.3, r * 1.12, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.pebble;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.12, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.pebbleShine;
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.35, cy - r * 0.35, r * 0.34, r * 0.22, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

/** Whose groove it is: a rim in their colour and a hatch that leans their way, so colour is never the only sign. */
export function drawPaw(ctx: Ctx, x: number, y: number, cell: number, color: string, seat: 0 | 1): void {
  const pad = Math.max(2.5, cell * 0.12);
  const w = cell - pad * 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  round(ctx, x + pad, y + pad, w, w, cell * 0.16);
  ctx.stroke();
  ctx.clip();
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.4;
  const gap = Math.max(5, cell * 0.24);
  ctx.beginPath();
  for (let d = -w; d < w * 2; d += gap) {
    if (seat === 0) {
      ctx.moveTo(x + pad + d, y + pad + w);
      ctx.lineTo(x + pad + d + w, y + pad);
    } else {
      ctx.moveTo(x + pad + d, y + pad);
      ctx.lineTo(x + pad + d + w, y + pad + w);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawPebbleDot(ctx: Ctx, x: number, y: number, cell: number, color: string, seat: 0 | 1): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + cell * (seat === 0 ? 0.24 : 0.76), y + cell * 0.76, Math.max(1.8, cell * 0.08), 0, Math.PI * 2);
  ctx.fill();
}

/** A given: a tiny shell set into its groove, or a ring around its pebble. */
export function drawGiven(ctx: Ctx, x: number, y: number, cell: number, traced: boolean, t: SandTones): void {
  const cx = x + cell / 2;
  const cy = y + cell / 2;
  if (!traced) {
    ctx.strokeStyle = t.pebble;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.33, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  const r = cell * 0.25;
  ctx.fillStyle = t.shell;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 1.5, cy, cx - r * 0.8, cy - r * 0.7);
  ctx.quadraticCurveTo(cx, cy - r * 1.5, cx + r * 0.8, cy - r * 0.7);
  ctx.quadraticCurveTo(cx + r * 1.5, cy, cx, cy + r);
  ctx.fill();
  ctx.strokeStyle = t.shellLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const dx of [-0.55, 0, 0.55]) {
    ctx.moveTo(cx, cy + r * 0.8);
    ctx.lineTo(cx + dx * r, cy - r * 0.7);
  }
  ctx.stroke();
}

/** Two rings that spread once, and a wavy underline that stays. `t01` 1 is the resting look. */
export function drawSlip(ctx: Ctx, x: number, y: number, cell: number, t: SandTones, t01: number): void {
  const cx = x + cell / 2;
  const cy = y + cell / 2;
  ctx.strokeStyle = t.ripple;
  ctx.lineWidth = 2;
  for (const base of [0.26, 0.42]) {
    ctx.globalAlpha = t01 < 1 ? 1 - t01 * 0.35 : 0.65;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * base * (0.55 + 0.45 * t01), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const y0 = y + cell * 0.93;
  const step = cell / 6;
  ctx.beginPath();
  ctx.moveTo(x + step, y0);
  for (let k = 1; k <= 4; k++) ctx.quadraticCurveTo(x + step * (k + 0.5), y0 + (k % 2 ? -3 : 3), x + step * (k + 1), y0);
  ctx.stroke();
}

/** My partner's cursor: a small paw in their colour. */
export function drawPawCursor(ctx: Ctx, x: number, y: number, cell: number, color: string, rim: string): void {
  const s = Math.max(16, cell * 0.62);
  const cx = x + cell * 0.74;
  const cy = y + cell * 0.74;
  const blob = (dx: number, dy: number, rx: number, ry: number): void => {
    ctx.beginPath();
    ctx.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  ctx.fillStyle = color;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.5;
  blob(0, 0.14, 0.3, 0.25);
  blob(-0.32, -0.12, 0.11, 0.14);
  blob(-0.11, -0.28, 0.11, 0.14);
  blob(0.11, -0.28, 0.11, 0.14);
  blob(0.32, -0.12, 0.11, 0.14);
}

export const REVEAL = { fade: 300, wave: 1100, title: 1200, done: 1500, step: 40, bloom: 260 } as const;

/** How far a grain is into its colour (0 to 1) at `ms` into the reveal; the wave crosses one diagonal at a time. */
export function bloomAt(ms: number, size: number, i: number): number {
  const diagonal = (i % size) + Math.floor(i / size);
  const step = Math.min(REVEAL.step, (REVEAL.wave - REVEAL.fade - REVEAL.bloom) / (2 * size - 2));
  return Math.max(0, Math.min(1, (ms - REVEAL.fade - diagonal * step) / REVEAL.bloom));
}
