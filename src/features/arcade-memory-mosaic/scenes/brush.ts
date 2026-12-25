// Shared brushes for the Cove scenes. All shapes are drawn in the logical 900 x 1200 space.
import type { Rng } from '@/core/gamekit';

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const OUTLINE = 'rgba(38, 30, 34, 0.55)';

/** Horizontal bands with a wavy lower edge: skies and water never have a large flat area. */
export function bands(ctx: Ctx, r: Rng, y0: number, y1: number, colors: readonly string[], wobble = 14): void {
  const step = (y1 - y0) / colors.length;
  colors.forEach((color, i) => {
    const y = y0 + i * step;
    const phase = r.next() * TAU;
    const long = 260 + r.next() * 260;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, i === 0 ? y : y + Math.sin(phase) * wobble);
    if (i > 0) for (let x = 0; x <= 900; x += 30) ctx.lineTo(x, y + Math.sin(phase + (x / long) * TAU) * wobble);
    else ctx.lineTo(900, y);
    ctx.lineTo(900, y1);
    ctx.lineTo(0, y1);
    ctx.closePath();
    ctx.fill();
  });
}

export function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0, stroke = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = stroke;
    ctx.stroke();
  }
}

/** A closed or open smooth line through points. */
export function trace(ctx: Ctx, pts: ReadonlyArray<readonly [number, number]>): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

export function star(ctx: Ctx, x: number, y: number, size: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const d = i % 2 ? size * 0.32 : size;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

export function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha = 0.7): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

/** Short curved strokes on water. */
export function ripples(ctx: Ctx, r: Rng, y0: number, y1: number, count: number, colors: readonly string[]): void {
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const depth = r.next();
    const y = y0 + depth * (y1 - y0);
    const x = r.next() * 900;
    const w = 24 + depth * 80 * (0.5 + r.next());
    ctx.strokeStyle = r.pick(colors);
    ctx.lineWidth = 2 + depth * 4;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w / 2, y - 5 - depth * 7, x, y);
    ctx.quadraticCurveTo(x + w / 2, y + 5 + depth * 7, x + w, y);
    ctx.stroke();
  }
}

/** A kelp ribbon with leaves, from its root up. `lean` is how far the tip drifts sideways. */
export function kelp(ctx: Ctx, r: Rng, x: number, y: number, height: number, lean: number, stem: string, leaf: string, size = 1): void {
  const phase = r.next() * TAU;
  const at = (t: number): [number, number] => [x + lean * t * t + Math.sin(phase + t * 7) * 20 * size * t, y - height * t];
  const n = Math.max(6, Math.round(height / (48 * size)));
  for (let i = 1; i <= n; i++) {
    const [lx, ly] = at(i / n);
    const side = i % 2 ? 1 : -1;
    const len = (62 - (i / n) * 26) * size;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(side * (0.55 + r.next() * 0.4) + (side < 0 ? Math.PI : 0));
    ctx.fillStyle = i % 3 ? leaf : stem;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -17 * size, len, 0);
    ctx.quadraticCurveTo(len * 0.5, 17 * size, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = stem;
  ctx.lineCap = 'round';
  ctx.lineWidth = 11 * size;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) ctx.lineTo(...at(i / 24));
  ctx.stroke();
}

export interface OtterPaint { fur: string; dark: string; belly: string; asleep?: boolean }
export const RIVER: OtterPaint = { fur: '#8a5a3b', dark: '#5f3b27', belly: '#e9cfa8' };
export const DRIFT: OtterPaint = { fur: '#a98563', dark: '#77593f', belly: '#f6e6c9' };

/** An otter floating on its back, head to the left; `flip` puts the head on the right. */
export function floatingOtter(ctx: Ctx, x: number, y: number, s: number, rot: number, paint: OtterPaint, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(flip ? -s : s, s);
  ctx.lineJoin = 'round';
  // Tail and feet
  ctx.fillStyle = paint.dark;
  ctx.beginPath();
  ctx.moveTo(140, -8);
  ctx.quadraticCurveTo(236, -30, 262, 20);
  ctx.quadraticCurveTo(206, 34, 136, 26);
  ctx.fill();
  blob(ctx, 150, -30, 34, 15, paint.dark, -0.5, 4);
  blob(ctx, 172, 0, 34, 15, paint.dark, -0.15, 4);
  // Body
  blob(ctx, 34, 6, 136, 52, paint.fur, 0.02, 5);
  blob(ctx, 30, -8, 110, 34, paint.belly, 0.02);
  // Head
  blob(ctx, -142, -52, 16, 16, paint.dark, 0, 4);
  blob(ctx, -62, -58, 16, 16, paint.dark, 0, 4);
  blob(ctx, -104, -12, 62, 56, paint.fur, 0, 5);
  blob(ctx, -106, 6, 40, 30, paint.belly);
  blob(ctx, -106, -8, 12, 8, '#33241f');
  ctx.strokeStyle = '#33241f';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-106, 0);
  ctx.quadraticCurveTo(-106, 13, -119, 12);
  ctx.moveTo(-106, 0);
  ctx.quadraticCurveTo(-106, 13, -93, 12);
  for (const ex of [-130, -80]) {
    if (paint.asleep) {
      ctx.moveTo(ex - 9, -22);
      ctx.quadraticCurveTo(ex, -12, ex + 9, -22);
    }
  }
  ctx.stroke();
  if (!paint.asleep) {
    for (const ex of [-130, -80]) {
      blob(ctx, ex, -22, 7, 9, '#33241f');
      blob(ctx, ex + 2, -25, 2.6, 2.6, '#ffffff');
    }
  }
  ctx.fillStyle = 'rgba(226, 110, 90, 0.4)';
  for (const ex of [-140, -70]) {
    ctx.beginPath();
    ctx.ellipse(ex, -4, 10, 6, 0, 0, TAU);
    ctx.fill();
  }
  // Paws on the belly
  blob(ctx, -20, -26, 20, 13, paint.dark, 0.4, 4);
  blob(ctx, 18, -30, 20, 13, paint.dark, -0.4, 4);
  ctx.restore();
}

/** A scallop, hinge down. */
export function scallop(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string, rib: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, s * 0.7);
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 + i / n) + 0.0001;
    const px = Math.cos(a) * s;
    const py = Math.sin(a) * s * 0.92;
    if (i === 0) ctx.lineTo(px, py + s * 0.1);
    else {
      const m = Math.PI * (1 + (i - 0.5) / n);
      ctx.quadraticCurveTo(Math.cos(m) * s * 1.2, Math.sin(m) * s * 1.12, px, py + (i === n ? s * 0.1 : 0));
    }
  }
  ctx.lineTo(s * 0.22, s * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = rib;
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    const a = Math.PI * (1 + i / n);
    ctx.moveTo(Math.cos(a) * s * 0.18, s * 0.55);
    ctx.lineTo(Math.cos(a) * s * 0.84, Math.sin(a) * s * 0.78);
  }
  ctx.stroke();
  ctx.restore();
}
