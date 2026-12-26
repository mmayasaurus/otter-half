// Draws one frame of the table: wet sand, the rope-edged tray, the guide, every piece, holds and glows (spec 4.14).
import { rng } from '@/core/gamekit';
import type { Group } from '../logic/board';
import { SPRITE_MARGIN } from '../logic/budget';
import { cutLines } from '../logic/cut';
import type { Sprites } from './sprites';
import type { Pulse, Stage } from './stage';

const SHADOW_LIMIT = 12;
const HOLD_SCALE = 1.03;

/** Grains and shell crumbs, the same on every visit. */
const GRAINS = (() => {
  const r = rng('mosaic-sand');
  return Array.from({ length: 260 }, () => ({ x: r.next(), y: r.next(), s: 1 + r.next() * 2.4, light: r.chance(0.5) }));
})();
const lines = new WeakMap<object, Path2D>();

/** The table stands in the shallows: rows of small waves that move with the view, not with the clock. */
function drawWater(ctx: CanvasRenderingContext2D, st: Stage): void {
  const { size, view, table: t } = st;
  const top = -view.y * view.s;
  ctx.save();
  ctx.strokeStyle = st.colors.water;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  const drift = ((-view.x * view.s) % 96) - 96;
  for (let row = Math.floor(-top / 44) - 1, y = top + row * 44; y < size.h + 12; row++, y += 44) {
    if (y > top + t.top * view.s + 12 && y < top + t.bottom * view.s - 12 && t.left * view.s - view.x * view.s <= 0 && t.right * view.s - view.x * view.s >= size.w) continue;
    for (let x = drift + (row & 1) * 48; x < size.w + 48; x += 96) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 11, y - 9, x + 22, y);
      ctx.quadraticCurveTo(x + 33, y + 9, x + 44, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawTable(ctx: CanvasRenderingContext2D, st: Stage): void {
  const { table: t, colors: c, view } = st;
  const w = t.right - t.left;
  const h = t.bottom - t.top;
  ctx.fillStyle = c.sand;
  ctx.beginPath();
  ctx.roundRect(t.left, t.top, w, h, 34);
  ctx.fill();
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 3 / view.s;
  ctx.stroke();
  // Two tide lines and a scatter of grains
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5 / view.s;
  ctx.beginPath();
  for (let k = 1; k <= 5; k++) {
    const y = t.top + (h * k) / 6;
    ctx.moveTo(t.left + 12, y);
    for (let i = 0; i < 6; i++) {
      const x = t.left + 12 + ((w - 24) * i) / 6;
      const step = (w - 24) / 6;
      ctx.quadraticCurveTo(x + step / 2, y + (i % 2 ? 16 : -16), x + step, y);
    }
  }
  ctx.stroke();
  for (const light of [true, false]) {
    ctx.fillStyle = light ? c.surface : c.rope;
    ctx.globalAlpha = light ? 0.5 : 0.32;
    for (const g of GRAINS) if (g.light === light) ctx.fillRect(t.left + 10 + g.x * (w - 24), t.top + 10 + g.y * (h - 24), g.s / view.s, g.s / view.s);
  }
  ctx.restore();
}

function drawFrame(ctx: CanvasRenderingContext2D, st: Stage): void {
  const { table: t, colors: c, sprites } = st;
  ctx.fillStyle = c.tray;
  ctx.fillRect(-4, -4, t.pw + 8, t.ph + 8);
  if (st.guide > 0 && sprites && !st.finished) {
    ctx.save();
    ctx.globalAlpha = st.guide;
    ctx.drawImage(sprites.texture, 0, 0, t.pw, t.ph);
    ctx.restore();
  }
  // Rope: a thick cord with a lighter twist running along it
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(-9, -9, t.pw + 18, t.ph + 18, 9);
  ctx.strokeStyle = c.ropeDark;
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = c.rope;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = c.ropeDark;
  ctx.globalAlpha = 0.6;
  ctx.setLineDash([3, 11]);
  ctx.stroke();
  ctx.restore();
}

function drawGlowRing(ctx: CanvasRenderingContext2D, st: Stage): void {
  const { table: t } = st;
  const whole = st.finished ? st.reveal : 0;
  if (st.ring === undefined && whole <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-9, -9, t.pw + 18, t.ph + 18, 9);
  ctx.strokeStyle = st.colors.glow;
  ctx.lineCap = 'round';
  if (whole > 0) {
    ctx.globalAlpha = 0.35 * whole;
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.globalAlpha = whole;
    ctx.lineWidth = 9;
    ctx.stroke();
  } else if (st.ring !== undefined) {
    const length = 2 * (t.pw + t.ph) + 72;
    ctx.setLineDash([length * 0.22, length]);
    ctx.lineDashOffset = -st.ring * length;
    ctx.globalAlpha = Math.sin(Math.PI * st.ring);
    ctx.lineWidth = 13;
    ctx.stroke();
  }
  ctx.restore();
}

/** The smallest set of atlases that still has a pixel for every pixel on screen. */
function levelFor(sprites: Sprites, pixelsPerUnit: number): number {
  let level = 0;
  while (level + 1 < sprites.levels.length && sprites.q / 2 ** (level + 1) >= pixelsPerUnit) level++;
  return level;
}

/** Draws a group's sprites; `scale` grows it about its own centre. */
function drawPieces(ctx: CanvasRenderingContext2D, st: Stage, g: Group, scale: number, pulseOf: Map<number, Pulse> | null): void {
  const { sprites, cut, view, size } = st;
  if (!sprites) return;
  const w = sprites.sw / sprites.q;
  const h = sprites.sh / sprites.q;
  const level = levelFor(sprites, view.s * st.dpr);
  const sheets = sprites.levels[level];
  const f = 1 / 2 ** level;
  const sw = sprites.sw * f;
  const sh = sprites.sh * f;
  const x0 = view.x - w;
  const y0 = view.y - h;
  const x1 = view.x + size.w / view.s;
  const y1 = view.y + size.h / view.s;
  if (scale !== 1) {
    const p = g.pieces[g.pieces.length >> 1];
    const c = p % cut.cols;
    const cx = (c + 0.5) * cut.cw + st.ox[p];
    const cy = ((p - c) / cut.cols + 0.5) * cut.ch + st.oy[p];
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }
  for (const p of g.pieces) {
    const c = p % cut.cols;
    const x = c * cut.cw - SPRITE_MARGIN + st.ox[p];
    const y = ((p - c) / cut.cols) * cut.ch - SPRITE_MARGIN + st.oy[p];
    if (x < x0 || y < y0 || x > x1 || y > y1) continue;
    const cell = sprites.cells[p];
    const pulse = pulseOf?.get(p);
    if (pulse) {
      const k = 1 + 0.04 * Math.sin(Math.PI * Math.min(1, pulse.t / 0.16));
      ctx.drawImage(sheets[cell.atlas], cell.x * f, cell.y * f, sw, sh, pulse.cx + (x - pulse.cx) * k, pulse.cy + (y - pulse.cy) * k, w * k, h * k);
    } else ctx.drawImage(sheets[cell.atlas], cell.x * f, cell.y * f, sw, sh, x, y, w, h);
  }
}

function outline(ctx: CanvasRenderingContext2D, st: Stage, pieces: readonly number[], key: string, ox: number, oy: number, color: string, px: number, dash?: number[]): void {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.strokeStyle = color;
  ctx.lineWidth = px / st.view.s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dash) ctx.setLineDash(dash.map((d) => d / st.view.s));
  ctx.stroke(st.rim(pieces, key));
  ctx.restore();
}

const keyOf = (g: Group): string => `${g.id}:${g.pieces.length}`;

function drawHeld(ctx: CanvasRenderingContext2D, st: Stage, g: Group, color: string, mine: boolean): void {
  ctx.save();
  if (!mine && st.wobble > 0) ctx.translate(Math.sin(st.wobble * 62) * 6 / st.view.s, 0);
  if (g.pieces.length <= SHADOW_LIMIT) {
    ctx.save();
    ctx.shadowColor = 'rgba(20, 14, 8, 0.45)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    drawPieces(ctx, st, g, HOLD_SCALE, null);
    ctx.restore();
  }
  drawPieces(ctx, st, g, HOLD_SCALE, null);
  const p = g.pieces[0];
  outline(ctx, st, g.pieces, keyOf(g), st.ox[p], st.oy[p], st.colors.surface, 6);
  outline(ctx, st, g.pieces, keyOf(g), st.ox[p], st.oy[p], color, 3);
  if (mine && st.held?.kind === 'tap') outline(ctx, st, g.pieces, keyOf(g), st.ox[p], st.oy[p], st.colors.ink, 1.5, [5, 6]);
  ctx.restore();
}

export function drawStage(ctx: CanvasRenderingContext2D, st: Stage): void {
  const { view, size, colors: c, sprites, table: t } = st;
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, size.w, size.h);
  drawWater(ctx, st);
  ctx.save();
  ctx.scale(view.s, view.s);
  ctx.translate(-view.x, -view.y);
  ctx.imageSmoothingQuality = 'high';
  drawTable(ctx, st);
  drawFrame(ctx, st);
  if (sprites) {
    const theirs = st.partnerGroup;
    const mine = st.heldGroup;
    let pulseOf: Map<number, Pulse> | null = null;
    for (const pulse of st.pulses) {
      pulseOf ??= new Map();
      for (const p of pulse.pieces) pulseOf.set(p, pulse);
    }
    for (const g of st.board.groups) {
      if (g === mine || (g === theirs && !g.placed) || st.hidden.has(g.id)) continue;
      drawPieces(ctx, st, g, 1, pulseOf);
    }
    for (const s of st.shines) {
      const k = s.t / s.life;
      const g = st.board.of[s.pieces[0]];
      const key = `shine${s.pieces.length}:${s.pieces[0]}`;
      ctx.save();
      ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.75));
      outline(ctx, st, s.pieces, key, st.ox[g.pieces[0]], st.oy[g.pieces[0]], s.color, 9);
      outline(ctx, st, s.pieces, key, st.ox[g.pieces[0]], st.oy[g.pieces[0]], c.surface, 2.5);
      ctx.restore();
    }
    if (theirs && !theirs.placed && !st.finished) drawHeld(ctx, st, theirs, c.theirs, false);
    if (mine) {
      const { target } = st;
      if (target) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        if (target.group && !target.group.placed) outline(ctx, st, target.group.pieces, keyOf(target.group), target.group.ox, target.group.oy, c.glow, 8);
        ctx.restore();
        outline(ctx, st, mine.pieces, keyOf(mine), target.ox, target.oy, c.glow, 6);
        outline(ctx, st, mine.pieces, keyOf(mine), target.ox, target.oy, c.ink, 1.5, [6, 6]);
      }
      drawHeld(ctx, st, mine, c.mine, true);
    }
    if (st.reveal > 0) {
      ctx.save();
      ctx.globalAlpha = st.reveal;
      ctx.drawImage(sprites.texture, 0, 0, t.pw, t.ph);
      if (st.finishLines) {
        let path = lines.get(st.cut);
        if (!path) lines.set(st.cut, (path = cutLines(st.cut)));
        ctx.strokeStyle = 'rgba(20, 24, 28, 0.35)';
        ctx.lineWidth = 1.25 / view.s;
        ctx.stroke(path);
      }
      ctx.restore();
    }
  }
  drawGlowRing(ctx, st);
  st.particles.draw(ctx);
  ctx.restore();
}

