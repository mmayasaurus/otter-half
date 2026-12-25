// Everything the pool draws on top of the board kit's sand: urchins, kelp, digits, rings and paws.
// Flat shapes with a soft outline, sized in fractions of a cell so they stay clear from 24 to 56 px.
import type { TokenName } from '@/core/gamekit';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export const INK_TOKENS = [
  'primary', 'good', 'accent', 'adventure', 'warn', 'together', 'ink', 'ink-2', 'surface', 'line-strong', 'select', 'shell',
] as const satisfies readonly TokenName[];
export type Palette = Record<(typeof INK_TOKENS)[number], string>;

const DIGIT_TOKENS = ['primary', 'good', 'accent', 'adventure', 'warn', 'together', 'ink', 'ink-2'] as const;

/** The number is the information; its colour only helps the eye. */
export function drawDigit(ctx: Ctx, cx: number, cy: number, cell: number, n: number, colors: Palette, font: string, scale = 1): void {
  if (n < 1 || n > 8) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.font = `700 ${Math.round(cell * 0.64)}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colors[DIGIT_TOKENS[n - 1]!];
  // Centre on the figure itself: fonts disagree about 'middle'.
  const m = ctx.measureText(String(n));
  const up = m.actualBoundingBoxAscent || cell * 0.42;
  const down = m.actualBoundingBoxDescent || 0;
  ctx.fillText(String(n), 0, (up - down) / 2);
  ctx.restore();
}

export type UrchinMood = 'awake' | 'grumpy' | 'asleep';

/** A round, soft, spiky fellow. `r` is the reach of the spikes. */
export function drawUrchin(ctx: Ctx, cx: number, cy: number, r: number, mood: UrchinMood, colors: Palette, opts?: { pop?: number; alpha?: number }): void {
  const pop = opts?.pop ?? 1;
  if (r <= 0 || pop <= 0) return;
  ctx.save();
  if (opts?.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  const body = colors.adventure;
  const spikes = 14;
  ctx.strokeStyle = body;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, r * 0.15);
  ctx.beginPath();
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * TAU + 0.1;
    const len = r * (i % 2 ? 0.84 : 1);
    ctx.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
  }
  ctx.stroke();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, 0, TAU);
  ctx.fill();
  // A lit crown.
  ctx.globalAlpha *= 0.28;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, -r * 0.34, r * 0.24, r * 0.13, -0.5, 0, TAU);
  ctx.fill();
  ctx.globalAlpha /= 0.28;

  const eye = r * 0.24;
  if (mood !== 'asleep') {
    ctx.fillStyle = colors.accent;
    ctx.globalAlpha *= 0.85;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * r * 0.42, r * 0.2, r * 0.13, r * 0.09, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha /= 0.85;
  }
  const lid = (x: number): void => {
    ctx.beginPath();
    ctx.arc(x, -r * 0.02, r * 0.13, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  };
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = Math.max(1.1, r * 0.08);
  lid(eye);
  if (mood === 'asleep') lid(-eye);
  else {
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(-eye, 0, r * 0.17, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(-eye + r * 0.03, r * 0.02, r * 0.085, 0, TAU);
    ctx.fill();
    if (mood === 'grumpy') {
      ctx.beginPath();
      ctx.moveTo(-eye - r * 0.2, -r * 0.26);
      ctx.lineTo(-eye + r * 0.16, -r * 0.18);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Three wavy blades from one root. Solid = mine; a ring around the root = my partner's. */
export function drawKelp(ctx: Ctx, x: number, y: number, cell: number, color: string, opts?: { ringed?: boolean; grow?: number; alpha?: number; sway?: number }): void {
  const grow = opts?.grow ?? 1;
  if (grow <= 0) return;
  ctx.save();
  if (opts?.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  ctx.translate(x + cell / 2, y + cell * 0.8);
  if (opts?.ringed) {
    for (const [width, style] of [[0.13, 'rgba(38,30,18,.5)'], [0.075, color]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = cell * width;
      ctx.beginPath();
      ctx.ellipse(0, 0, cell * 0.27, cell * 0.11, 0, 0, TAU);
      ctx.stroke();
    }
  }
  // Squash and stretch: the sprig shoots up a little too far, then settles.
  ctx.scale(1 + (1 - grow) * 0.5, grow);
  const s = cell;
  const sway = (opts?.sway ?? 0) * s;
  const blades = new Path2D();
  blades.moveTo(0, 0);
  blades.bezierCurveTo(-s * 0.13, -s * 0.2, s * 0.13, -s * 0.38, sway, -s * 0.62);
  blades.moveTo(-s * 0.01, -s * 0.12);
  blades.quadraticCurveTo(-s * 0.23, -s * 0.18, -s * 0.23 + sway, -s * 0.4);
  blades.moveTo(s * 0.02, -s * 0.2);
  blades.quadraticCurveTo(s * 0.23, -s * 0.26, s * 0.22 + sway, -s * 0.47);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(38,30,18,.6)';
  ctx.lineWidth = s * 0.17;
  ctx.stroke(blades);
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.105;
  ctx.stroke(blades);
  ctx.restore();
}

/** A found urchin sits in a little bucket ring of its finder, whose initial is on a tag. */
export function drawCaught(ctx: Ctx, x: number, y: number, cell: number, color: string, initial: string, colors: Palette, font: string, pop = 1): void {
  const cx = x + cell / 2;
  const cy = y + cell / 2;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.26;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.45, 0, TAU);
  ctx.fill();
  ctx.globalAlpha /= 0.26;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, cell * 0.075);
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.43, 0, TAU);
  ctx.stroke();
  drawUrchin(ctx, cx - cell * 0.03, cy - cell * 0.03, cell * 0.32, 'asleep', colors, { pop });
  // The tag: ink on surface, so it reads on any member colour.
  const r = cell * 0.2;
  const tx = x + cell - r - 0.5;
  const ty = y + cell - r - 0.5;
  ctx.fillStyle = colors.surface;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, cell * 0.04);
  ctx.beginPath();
  ctx.arc(tx, ty, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colors.ink;
  ctx.font = `700 ${Math.round(cell * 0.28)}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial, tx, ty + cell * 0.015);
  ctx.restore();
}

/** The end of a cleared pool: each sleeper gets a kelp blanket. `p` 0..1 draws it up. */
export function drawBlanket(ctx: Ctx, x: number, y: number, cell: number, colors: Palette, p: number): void {
  if (p <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, cell, cell);
  ctx.clip();
  const top = y + cell * (1 - 0.44 * p);
  ctx.fillStyle = colors.good;
  ctx.beginPath();
  ctx.moveTo(x + cell * 0.08, y + cell);
  ctx.lineTo(x + cell * 0.08, top + cell * 0.05);
  for (let i = 0; i < 4; i++) {
    const x0 = x + cell * (0.08 + i * 0.21);
    ctx.quadraticCurveTo(x0 + cell * 0.105, top - cell * 0.09, x0 + cell * 0.21, top + cell * 0.05);
  }
  ctx.lineTo(x + cell * 0.92, y + cell);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.45)';
  ctx.lineWidth = Math.max(1, cell * 0.04);
  ctx.stroke();
  ctx.restore();
}

/** Small drifting z. `p` 0..1 is its life. */
export function drawSnore(ctx: Ctx, x: number, y: number, cell: number, colors: Palette, font: string, p: number): void {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.globalAlpha *= Math.sin(p * Math.PI);
  ctx.fillStyle = colors.ink;
  ctx.font = `700 ${Math.round(cell * 0.34)}px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('z', x + cell * (0.68 + p * 0.1), y + cell * (0.5 - p * 0.26));
  ctx.restore();
}

/** One paw print: a pad and four toes. */
export function drawPaw(ctx: Ctx, cx: number, cy: number, size: number, color: string, alpha = 1): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  const paint = (grow: number, style: string): void => {
    ctx.fillStyle = style;
    for (const [px, py, rx, ry] of [[0, 0.16, 0.25, 0.2], [-0.3, -0.06, 0.1, 0.12], [-0.11, -0.25, 0.1, 0.13], [0.11, -0.25, 0.1, 0.13], [0.3, -0.06, 0.1, 0.12]] as const) {
      ctx.beginPath();
      ctx.ellipse(px * size, py * size, rx * size + grow, ry * size + grow, 0, 0, TAU);
      ctx.fill();
    }
  };
  paint(1.2, 'rgba(255,255,255,.85)');
  paint(0, color);
  ctx.restore();
}

export function roundedBox(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A ring around one cell, dark-edged so it shows on sand and on water. */
export function drawRing(ctx: Ctx, x: number, y: number, cell: number, color: string, opts?: { width?: number; alpha?: number; inset?: number; dash?: boolean }): void {
  const inset = opts?.inset ?? 1;
  const width = opts?.width ?? 3;
  ctx.save();
  ctx.globalAlpha *= opts?.alpha ?? 1;
  roundedBox(ctx, x + inset, y + inset, cell - inset * 2, cell - inset * 2, Math.min(cell * 0.2, 9));
  if (opts?.dash) ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(30,24,14,.4)';
  ctx.lineWidth = width + 1.6;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/** The spent sonar: a dashed frame around its block and a badge with the count. */
export function drawPing(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, value: string, colors: Palette, font: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundedBox(ctx, box.x + 1.5, box.y + 1.5, box.w - 3, box.h - 3, 9);
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = 'rgba(30,24,14,.35)';
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.setLineDash([]);
  const r = 10.5;
  const cx = box.x + box.w - r * 0.55;
  const cy = box.y + r * 0.55;
  ctx.fillStyle = colors.surface;
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colors.ink;
  ctx.font = `700 14px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, cx, cy + 0.5);
  ctx.restore();
}

/** Mode reminder under the finger: a droplet for Dip, a sprig for Kelp. */
export function drawModeMark(ctx: Ctx, cx: number, cy: number, r: number, kind: 'dip' | 'kelp', colors: Palette): void {
  ctx.save();
  ctx.fillStyle = colors.surface;
  ctx.strokeStyle = colors['line-strong'];
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (kind === 'kelp') drawKelp(ctx, cx - r * 0.8, cy - r * 0.62, r * 1.6, colors.good);
  else {
    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.62);
    ctx.bezierCurveTo(cx + r * 0.2, cy - r * 0.2, cx + r * 0.46, cy, cx + r * 0.46, cy + r * 0.2);
    ctx.arc(cx, cy + r * 0.2, r * 0.46, 0, Math.PI);
    ctx.bezierCurveTo(cx - r * 0.46, cy, cx - r * 0.2, cy - r * 0.2, cx, cy - r * 0.62);
    ctx.fill();
  }
  ctx.restore();
}
