// Everything on the canvas: clams, bubbles, currents, pearls, the aim line and the sand. Coordinates are field-local
// (0..336 x 0..432) unless a name says strip. Clams are drawn once per look into offscreen sprites.
import { rng } from '@/core/gamekit';
import { boardTheme } from '@/kits/arcade-board-kit';
import type { BoardLayout, BoardTheme } from '@/kits/arcade-board-kit';
import { CELL, FIELD_H, FIELD_W } from '../logic/constants';

export type Ctx = CanvasRenderingContext2D;

export const VIEW_W = 360;
export const VIEW_H = 540;
export const FIELD_X = 12;
export const FIELD_Y = 8;
/** Top of the sand strip, in canvas units. */
export const STRIP_Y = 440;
export const LAYOUT: BoardLayout = { x: FIELD_X, y: FIELD_Y, cell: CELL, cols: 7, rows: 9, w: FIELD_W, h: FIELD_H, hex: false, rowPitch: CELL };

const TAU = Math.PI * 2;
const FONT = "800 17px 'Nunito Variable', Nunito, system-ui, sans-serif";
const FONT_SMALL = "800 15px 'Nunito Variable', Nunito, system-ui, sans-serif";
const OUTLINE = '#2B1712';

// ---------------------------------------------------------------- shells

interface Tint { lid: string; rim: string; rib: string; base: string }
/** Paler clams are nearly there; deep ones have a long way to go. The number always says it too. */
const TINTS: readonly Tint[] = [
  { lid: '#F3C98B', rim: '#8E5A22', rib: '#D9A660', base: '#E2B06C' },
  { lid: '#F0A57A', rim: '#8A4220', rib: '#D5835A', base: '#DC8C62' },
  { lid: '#E2808A', rim: '#7E2F40', rib: '#C4616E', base: '#CC6B77' },
  { lid: '#B98AC9', rim: '#5B3270', rib: '#9B6CAE', base: '#A377B4' },
  { lid: '#7C98D0', rim: '#2D4478', rib: '#5F7CB6', base: '#6885BF' },
  { lid: '#5C7F86', rim: '#1F3F47', rib: '#46666D', base: '#4E7078' },
];
const BANDS = [4, 11, 23, 39, 69];
export const tintOf = (hits: number): number => {
  const i = BANDS.findIndex((top) => hits <= top);
  return i < 0 ? TINTS.length - 1 : i;
};

const SPRITE_SCALE = 3;
const sprites = new Map<string, HTMLCanvasElement>();

function sprite(key: string, size: number, paint: (ctx: Ctx) => void): HTMLCanvasElement {
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = size * SPRITE_SCALE;
    canvas.height = size * SPRITE_SCALE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
      paint(ctx);
    }
    sprites.set(key, canvas);
  }
  return canvas;
}

export interface ClamLook { tint: number; open: number; old: boolean; eyes: boolean }

/** A 48-unit cell with a 44-unit clam in it: base shell, dark smile, ribbed lid. `open` 0..4 lifts the lid. */
function paintClam(ctx: Ctx, { tint, open, old, eyes }: ClamLook): void {
  const t = TINTS[tint]!;
  const gap = [0, 2, 4, 7, 14][open]!;
  const lidTop = 3 - (open === 4 ? 3 : 0);
  const lidBottom = 34 - gap;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the base
  ctx.beginPath();
  ctx.moveTo(3, 30);
  ctx.quadraticCurveTo(2.5, 45.5, 13, 45.5);
  ctx.lineTo(35, 45.5);
  ctx.quadraticCurveTo(45.5, 45.5, 45, 30);
  ctx.closePath();
  ctx.fillStyle = t.base;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = t.rim;
  ctx.stroke();
  // the inside
  if (gap > 0) {
    ctx.beginPath();
    ctx.ellipse(24, 34, 19.5, 5 + gap * 0.5, 0, 0, TAU);
    ctx.fillStyle = '#4A1F2A';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(24, 37.5, 13, 3.6, 0, 0, TAU);
    ctx.fillStyle = '#F2A9A4';
    ctx.fill();
  }
  if (eyes) {
    const y = open === 4 ? 27 : lidBottom + 6.5;
    for (const x of [17.5, 30.5]) {
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, TAU);
      ctx.fillStyle = '#FFF9EC';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y + (open === 4 ? 0 : 1.2), 2, 0, TAU);
      ctx.fillStyle = OUTLINE;
      ctx.fill();
      if (open !== 4) { // sleepy: a heavy lid over each eye
        ctx.beginPath();
        ctx.arc(x, y, 4.6, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = t.rib;
        ctx.fill();
      }
    }
  }
  // the lid: a scalloped fan
  const lid = new Path2D();
  lid.moveTo(4, lidBottom);
  lid.bezierCurveTo(0.5, lidTop + 12, 9, lidTop, 24, lidTop);
  lid.bezierCurveTo(39, lidTop, 47.5, lidTop + 12, 44, lidBottom);
  for (let i = 0; i < 5; i++) {
    const x = 44 - i * 8;
    lid.quadraticCurveTo(x - 4, lidBottom + 5, x - 8, lidBottom);
  }
  lid.closePath();
  ctx.fillStyle = t.lid;
  ctx.fill(lid);
  ctx.save();
  ctx.clip(lid);
  ctx.strokeStyle = t.rib;
  ctx.lineWidth = 2;
  for (const x of [6, 14.5, 24, 33.5, 42]) {
    ctx.beginPath();
    ctx.moveTo(x, lidBottom + 4);
    ctx.quadraticCurveTo(24 + (x - 24) * 0.75, lidTop + 14, 24 + (x - 24) * 0.25, lidTop + 1);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.ellipse(14, lidTop + 7, 7, 2.8, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = t.rim;
  ctx.stroke(lid);
  if (old) { // barnacles, and a moustache of seaweed
    for (const [x, y, r] of [[9.5, 13, 3.2], [38, 10.5, 3.6], [41, 17.5, 2.5]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = '#EFE7D6';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#7D7364';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.35, 0, TAU);
      ctx.fillStyle = '#7D7364';
      ctx.fill();
    }
    ctx.strokeStyle = '#2F6B45';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, 35);
    ctx.quadraticCurveTo(16, 33, 11, 40);
    ctx.moveTo(24, 35);
    ctx.quadraticCurveTo(32, 33, 37, 40);
    ctx.stroke();
    ctx.strokeStyle = '#6DAA6F';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

export function clamSprite(look: ClamLook): HTMLCanvasElement {
  return sprite(`c${look.tint}.${look.open}.${look.old ? 1 : 0}.${look.eyes ? 1 : 0}`, CELL, (ctx) => paintClam(ctx, look));
}

/** 0 shut … 3 nearly there. */
export const openness = (hits: number, full: number): number =>
  Math.max(0, Math.min(3, Math.floor(4 * (1 - hits / Math.max(1, full)))));

export interface ClamPose { x: number; y: number; hits: number; full: number; old: boolean; squash?: number; alpha?: number; scale?: number; wide?: boolean; tilt?: number }

/** One clam with its number, at the top left corner of its cell. */
export function drawClam(ctx: Ctx, p: ClamPose): void {
  const { x, y, hits, full, old, squash = 0, alpha = 1, scale = 1, wide = false, tilt = 0 } = p;
  const look: ClamLook = wide
    ? { tint: tintOf(hits), open: 4, old, eyes: true }
    : { tint: tintOf(hits), open: hits <= 3 ? 3 : openness(hits, full), old, eyes: hits <= 3 };
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + CELL / 2, y + CELL / 2);
  if (tilt !== 0) ctx.rotate(tilt);
  ctx.scale(scale * (1 + squash), scale * (1 - squash));
  ctx.drawImage(clamSprite(look), -CELL / 2, -CELL / 2, CELL, CELL);
  if (!wide && hits > 0) {
    ctx.font = hits > 99 ? FONT_SMALL : FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(String(hits), 0, -5.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(hits), 0, -5.5);
  }
  ctx.restore();
}

/** "This one comes ashore if it is still here after your launch." */
export function drawPip(ctx: Ctx, x: number, y: number, warn: string, ink: string): void {
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TAU);
  ctx.fillStyle = warn;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.fillText('!', x, y + 0.5);
}

// ---------------------------------------------------------------- pickups

export function drawBubble(ctx: Ctx, cx: number, cy: number, r = 14, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fillStyle = 'rgba(235, 252, 255, 0.42)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#F4FEFF';
  ctx.stroke();
  drawPearl(ctx, cx, cy + r * 0.1, r * 0.42);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, Math.PI * 1.08, Math.PI * 1.5);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();
}

/** A slow whirl with two arrowheads. `dir` 1 turns clockwise, -1 counter-clockwise. */
export function drawCurrent(ctx: Ctx, cx: number, cy: number, dir: 1 | -1, turn: number): void {
  const night = boardTheme() === 'night';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, TAU);
  ctx.fillStyle = night ? 'rgba(7, 38, 50, 0.55)' : 'rgba(9, 84, 104, 0.38)';
  ctx.fill();
  ctx.scale(dir, 1);
  ctx.rotate(turn);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#EAFBFF';
  for (let k = 0; k < 2; k++) {
    ctx.rotate(Math.PI);
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * 2.5;
      const r = 4 + (i / 12) * 9;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    const tip = 2.5;
    const x = Math.cos(tip) * 13;
    const y = Math.sin(tip) * 13;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tip + Math.PI / 2 + 0.25);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-2.5, -4.6);
    ctx.lineTo(-2.5, 4.6);
    ctx.closePath();
    ctx.fillStyle = '#EAFBFF';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawPearl(ctx: Ctx, x: number, y: number, r: number): void {
  const size = 24;
  const image = sprite('pearl', size, (c) => {
    const shade = c.createRadialGradient(9, 8, 1, 12, 12, 11);
    shade.addColorStop(0, '#FFFFFF');
    shade.addColorStop(0.5, '#FBF1F6');
    shade.addColorStop(1, '#CFB8D6');
    c.beginPath();
    c.arc(12, 12, 10, 0, TAU);
    c.fillStyle = shade;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = '#6D4F78';
    c.stroke();
  });
  const k = (r / 10) * size;
  ctx.drawImage(image, x - k / 2, y - k / 2, k, k);
}

// ---------------------------------------------------------------- the line

export interface LineLook { color: string; edge: string; dashed?: boolean }

export function drawPreview(ctx: Ctx, line: { dots: number[]; rings: number[]; end: [number, number] }, look: LineLook, from: [number, number]): void {
  ctx.save();
  if (look.dashed) {
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    for (let i = 0; i < line.dots.length; i += 2) ctx.lineTo(line.dots[i]!, line.dots[i + 1]!);
    ctx.lineTo(line.end[0], line.end[1]);
    ctx.setLineDash([9, 7]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = look.edge;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = look.color;
    ctx.stroke();
  } else {
    for (let i = 0; i < line.dots.length; i += 2) {
      const r = 3.1 - Math.min(1.3, i * 0.018);
      ctx.beginPath();
      ctx.arc(line.dots[i]!, line.dots[i + 1]!, r + 1.3, 0, TAU);
      ctx.fillStyle = look.edge;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(line.dots[i]!, line.dots[i + 1]!, r, 0, TAU);
      ctx.fillStyle = look.color;
      ctx.fill();
    }
  }
  for (let i = 0; i < line.rings.length; i += 2) {
    ctx.beginPath();
    ctx.arc(line.rings[i]!, line.rings[i + 1]!, 7, 0, TAU);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = look.edge;
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = look.color;
    ctx.stroke();
  }
  ctx.restore();
}

/** The partner's initial, at the end of their chalk line. */
export function drawInitial(ctx: Ctx, x: number, y: number, letter: string, color: string): void {
  const cx = Math.max(12, Math.min(FIELD_W - 12, x));
  const cy = Math.max(12, y);
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, TAU);
  ctx.fillStyle = '#FFFAF0';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.font = FONT_SMALL;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = OUTLINE;
  ctx.fillText(letter, cx, cy + 0.5);
}

// ---------------------------------------------------------------- shore

/** The rope along the top of the shallows; it turns `warn` when somebody has their toes in. */
export function drawRope(ctx: Ctx, warn: string | null, sway: number): void {
  const y = 8 * CELL;
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= FIELD_W; x += 12) ctx.lineTo(x, y + Math.sin(x / 26 + sway) * 1.6);
  };
  ctx.save();
  ctx.lineCap = 'round';
  path();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(43, 23, 18, 0.55)';
  ctx.stroke();
  path();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = warn ?? '#F6E3B8';
  ctx.stroke();
  path();
  ctx.setLineDash([3, 6]);
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = warn ? '#FFF3D6' : '#B98F4E';
  ctx.stroke();
  ctx.restore();
}

const SAND: Readonly<Record<BoardTheme, { top: string; bottom: string; speck: string; foam: string; wet: string }>> = {
  day: { top: '#EBD5A3', bottom: '#F4E5C1', speck: '#C6A768', foam: '#FFFFFF', wet: '#CFB47C' },
  night: { top: '#5D5039', bottom: '#4A402E', speck: '#84734F', foam: '#BFE0E4', wet: '#40361F' },
};

let sand: { key: string; canvas: HTMLCanvasElement } | null = null;

/** The colour the sand strip ends in, for the beach below the canvas. */
export const sandEnd = (): string => SAND[boardTheme()].bottom;
/** The same strip as a CSS background, for the beach beside a canvas that is narrower than the phone. */
export const sandBeside = (): string => {
  const { foam, wet, top, bottom } = SAND[boardTheme()];
  return `linear-gradient(${foam} 0 3%, ${wet} 3% 12%, ${top} 12%, ${bottom})`;
};

/** The strip under the field, in canvas units: foam, wet sand, speckles and a few pebbles. */
export function drawSand(ctx: Ctx, scale: number): void {
  const theme = boardTheme();
  const k = Math.min(3, Math.max(1, Math.ceil(scale * 2) / 2));
  const key = `${theme}.${k}`;
  const top = STRIP_Y - 8;
  const h = VIEW_H - top;
  if (sand?.key !== key) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(VIEW_W * k);
    canvas.height = Math.ceil(h * k);
    const c = canvas.getContext('2d');
    if (!c) return;
    c.scale(k, k);
    const look = SAND[theme];
    const edge = (lift: number): void => {
      c.beginPath();
      c.moveTo(0, h);
      c.lineTo(0, 8 - lift);
      for (let x = 0; x <= VIEW_W; x += 6) c.lineTo(x, 8 - lift + Math.sin(x / 19) * 1.8 + Math.sin(x / 43 + 1) * 1.6);
      c.lineTo(VIEW_W, h);
      c.closePath();
    };
    edge(3);
    c.fillStyle = look.foam;
    c.fill();
    edge(0);
    c.fillStyle = look.wet;
    c.fill();
    edge(-9);
    const fill = c.createLinearGradient(0, 12, 0, h);
    fill.addColorStop(0, look.top);
    fill.addColorStop(1, look.bottom);
    c.fillStyle = fill;
    c.fill();
    const r = rng('clam-clatter-sand');
    c.fillStyle = look.speck;
    for (let i = 0; i < 120; i++) {
      c.globalAlpha = r.range(0.25, 0.7);
      c.beginPath();
      c.arc(r.range(3, VIEW_W - 3), r.range(24, h - 3), r.range(0.6, 1.6), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    sand = { key, canvas };
  }
  ctx.drawImage(sand.canvas, 0, top, VIEW_W, h);
}

/** The shell cup beside the launcher, with a few pearls showing. */
export function drawCup(ctx: Ctx, x: number, y: number, pearls: number, bump = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + bump * 0.22, 1 + bump * 0.22);
  const heap: Array<[number, number]> = [[-6, -6], [6, -6], [0, -8], [-3, -12], [4, -12]];
  for (let i = Math.min(heap.length, pearls) - 1; i >= 0; i--) drawPearl(ctx, heap[i]![0], heap[i]![1], 4.6);
  ctx.beginPath();
  ctx.moveTo(-14, -5);
  ctx.quadraticCurveTo(-12, 11, 0, 11);
  ctx.quadraticCurveTo(12, 11, 14, -5);
  ctx.quadraticCurveTo(0, 1, -14, -5);
  ctx.closePath();
  ctx.fillStyle = '#F2A38C';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#7E3A2A';
  ctx.stroke();
  ctx.beginPath();
  for (const dx of [-6, 0, 6]) {
    ctx.moveTo(dx, -2.4 + Math.abs(dx) * -0.2);
    ctx.lineTo(dx * 0.35, 8);
  }
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function drawCount(ctx: Ctx, x: number, y: number, text: string, ink: string, halo: string): void {
  ctx.font = "800 18px 'Nunito Variable', Nunito, system-ui, sans-serif";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = halo;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = ink;
  ctx.fillText(text, x, y);
}

/** A pennant where the first pearl came home. */
export function drawFlag(ctx: Ctx, x: number, y: number, color: string, grow: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(grow, grow);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -26);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#6A4526';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1, -26);
  ctx.lineTo(18, -20.5);
  ctx.lineTo(1, -14);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.restore();
}
