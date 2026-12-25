// One frame of the board. The floor (frame, water, cells, sand, the current's row) is painted into a cached
// canvas and only redone when it changes; pieces and effects are drawn on top of it every frame.
import { boardTheme, drawBoardFrame, drawSandCell, SEA_TOKENS, type BoardLayout } from '@/kits/arcade-board-kit';
import { barnacleOf, type Bytes, colOf, glassOf, isBarnacle, isHole, rowOf, sandOf } from '../board';
import { SG_COLS, SG_GLASS, SG_ROWS } from '../constants';
import type { CurrentSpec } from '../types';
import { barnacleSprite, moundSprite, pieceSprite } from './sprites';
import type { Fire, Pose } from './timeline';

const TAU = Math.PI * 2;
export const CURRENT_COLOR = '#FFD166';
const CURRENT_INK = '#23424A';

// ---------- floor ----------

export interface Floor { key: string; canvas: HTMLCanvasElement; }

function floorKey(b: Bytes, layout: BoardLayout, dpr: number, w: number, h: number, current: CurrentSpec | undefined, due: boolean): string {
  let cells = '';
  for (let i = 0; i < b.length; i++) cells += isHole(b[i]) ? 'h' : sandOf(b[i]);
  return `${boardTheme()}|${layout.x},${layout.y},${layout.cell}|${w}x${h}@${dpr}|${cells}|${current ? `${current.row}${current.dir}${due}` : ''}`;
}

/** The floor for this board, repainted only when something about it changed. */
export function floorFor(
  floor: Floor | null, b: Bytes, layout: BoardLayout, dpr: number, w: number, h: number, current: CurrentSpec | undefined, due: boolean,
): Floor {
  const key = floorKey(b, layout, dpr, w, h, current, due);
  if (floor?.key === key) return floor;
  const canvas = floor?.canvas ?? document.createElement('canvas');
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paintFloor(ctx, b, layout, current, due);
  }
  return { key, canvas };
}

function paintFloor(ctx: CanvasRenderingContext2D, b: Bytes, layout: BoardLayout, current: CurrentSpec | undefined, due: boolean): void {
  const { x: ox, y: oy, cell, w } = layout;
  const night = boardTheme() === 'night';
  drawBoardFrame(ctx, layout, { well: 'water' });
  for (let i = 0; i < b.length; i++) {
    if (isHole(b[i])) continue;
    const x = ox + colOf(i) * cell;
    const y = oy + rowOf(i) * cell;
    ctx.beginPath();
    ctx.roundRect(x + 0.75, y + 0.75, cell - 1.5, cell - 1.5, cell * 0.16);
    ctx.fillStyle = night ? 'rgba(6,30,38,0.62)' : 'rgba(244,252,248,0.62)';
    ctx.fill();
    const sand = sandOf(b[i]);
    if (sand === 0) continue;
    drawSandCell(ctx, x, y, cell, 'covered', { variant: ((i * 7) & 3) as 0 | 1 | 2 | 3 });
    if (sand > 1) {
      ctx.fillStyle = night ? 'rgba(48,32,8,0.34)' : 'rgba(150,104,30,0.36)';
      ctx.beginPath();
      ctx.roundRect(x + 0.5, y + 0.5, cell - 1, cell - 1, cell * 0.1);
      ctx.fill();
    }
  }
  if (!current) return;
  const y = oy + current.row * cell;
  ctx.fillStyle = night ? 'rgba(255,209,102,0.16)' : 'rgba(255,214,120,0.42)';
  ctx.fillRect(ox, y, w, cell);
  ctx.strokeStyle = night ? 'rgba(255,209,102,0.75)' : 'rgba(176,112,0,0.7)';
  ctx.lineWidth = due ? 2.5 : 1.5;
  ctx.setLineDash(due ? [] : [cell * 0.14, cell * 0.1]);
  for (const ly of [y + 0.75, y + cell - 0.75]) {
    ctx.beginPath();
    ctx.moveTo(ox, ly);
    ctx.lineTo(ox + w, ly);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** The two tabs on the frame that mark the current's row and point the way it drifts. */
export function paintCurrentTabs(ctx: CanvasRenderingContext2D, layout: BoardLayout, current: CurrentSpec, due: boolean, pulse: number): void {
  const { x, y, cell, w } = layout;
  const cy = y + (current.row + 0.5) * cell;
  const th = cell * (0.56 + 0.1 * pulse);
  const tw = 11 + 2 * pulse;
  for (const cx of [x - 0.5, x + w + 0.5]) {
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, cy - th / 2, tw, th, 4.5);
    ctx.fillStyle = due ? '#FF9F43' : CURRENT_COLOR;
    ctx.fill();
    ctx.strokeStyle = CURRENT_INK;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const dy of due ? [-5.5, 5.5] : [0]) {
      ctx.beginPath();
      ctx.moveTo(cx - 2 * current.dir, cy + dy - 4);
      ctx.lineTo(cx + 2 * current.dir, cy + dy);
      ctx.lineTo(cx - 2 * current.dir, cy + dy + 4);
      ctx.stroke();
    }
  }
}

// ---------- pieces ----------

export interface PieceStyle {
  px: number;
  big: boolean;
  night: boolean;
  tintFor?: (glass: number) => 'mine' | 'theirs' | null;
  tint: { mine: string; theirs: string };
  /** Extra offset in pixels for the piece of a cell. */
  nudge: (cell: number) => { dx: number; dy: number } | null;
}

export function paintPieces(ctx: CanvasRenderingContext2D, layout: BoardLayout, b: Bytes, poses: readonly Pose[], style: PieceStyle): void {
  const { x: ox, y: oy, cell } = layout;
  for (let i = 0; i < b.length; i++) {
    if (!isBarnacle(b[i])) continue;
    const image = barnacleSprite(b[i], style.px);
    if (image) ctx.drawImage(image, ox + colOf(i) * cell, oy + rowOf(i) * cell, cell, cell);
  }
  for (const p of poses) {
    const image = pieceSprite(p.bits, style.px, style.big);
    if (!image || p.alpha <= 0) continue;
    const nudge = p.cell >= 0 ? style.nudge(p.cell) : null;
    const cx = ox + p.x * cell + (nudge?.dx ?? 0);
    const cy = oy + p.y * cell + (nudge?.dy ?? 0);
    const w = cell * p.sx;
    const h = cell * p.sy;
    ctx.globalAlpha = p.alpha;
    if (p.turn) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.turn);
      ctx.drawImage(image, -w / 2, -h / 2, w, h);
      ctx.restore();
    } else ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
    const glass = glassOf(p.bits);
    const owner = glass >= 0 ? style.tintFor?.(glass) : null;
    if (owner) paintRim(ctx, cx, cy, w, owner, style.tint[owner]);
    ctx.globalAlpha = 1;
  }
}

/** Mine: a solid ring with a notch at the bottom. Theirs: a dashed ring. */
function paintRim(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, owner: 'mine' | 'theirs', color: string): void {
  const s = size * 0.88;
  const r = s * 0.31;
  const half = s / 2;
  const trace = (): void => {
    ctx.beginPath();
    if (owner === 'mine') {
      const gap = s * 0.13;
      ctx.moveTo(cx + gap, cy + half);
      ctx.arcTo(cx + half, cy + half, cx + half, cy - half, r);
      ctx.arcTo(cx + half, cy - half, cx - half, cy - half, r);
      ctx.arcTo(cx - half, cy - half, cx - half, cy + half, r);
      ctx.arcTo(cx - half, cy + half, cx - gap, cy + half, r);
      ctx.lineTo(cx - gap, cy + half);
      ctx.lineTo(cx, cy + half - s * 0.12);
      ctx.closePath();
    } else ctx.roundRect(cx - half, cy - half, s, s, r);
  };
  ctx.lineJoin = 'round';
  trace();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.stroke();
  trace();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  if (owner === 'theirs') ctx.setLineDash([size * 0.13, size * 0.1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Sand heaped in front of whatever stands on it. */
export function paintMounds(ctx: CanvasRenderingContext2D, layout: BoardLayout, b: Bytes, px: number, night: boolean): void {
  for (let i = 0; i < b.length; i++) {
    const sand = isHole(b[i]) ? 0 : sandOf(b[i]);
    if (sand === 0) continue;
    const image = moundSprite(sand, night, px);
    if (image) ctx.drawImage(image, layout.x + colOf(i) * layout.cell, layout.y + rowOf(i) * layout.cell, layout.cell, layout.cell);
  }
}

// ---------- effects ----------

function flash(ctx: CanvasRenderingContext2D, layout: BoardLayout, cell: number, alpha: number, color: string): void {
  if (alpha <= 0) return;
  const { x, y, cell: s } = layout;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + colOf(cell) * s + 1, y + rowOf(cell) * s + 1, s - 2, s - 2, s * 0.2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function paintHits(ctx: CanvasRenderingContext2D, layout: BoardLayout, b: Bytes, cells: readonly number[], p: number): void {
  for (const c of cells) flash(ctx, layout, c, 0.75 * (1 - p), barnacleOf(b[c]) ? '#FFFFFF' : '#D9FFD0');
}

/** A special going off: a front that runs outward from it, plus its own signature. `p` is 0 to 1. */
export function paintFire(ctx: CanvasRenderingContext2D, layout: BoardLayout, fire: Fire, p: number, calm: boolean): void {
  const { x: ox, y: oy, cell: s } = layout;
  const cx = ox + (colOf(fire.at) + 0.5) * s;
  const cy = oy + (rowOf(fire.at) + 0.5) * s;
  if (calm) {
    for (const c of fire.cells) flash(ctx, layout, c, 0.6 * Math.sin(p * Math.PI), '#FFFFFF');
    return;
  }
  let far = 1;
  const dist = (c: number): number => Math.hypot(colOf(c) - colOf(fire.at), rowOf(c) - rowOf(fire.at));
  for (const c of fire.cells) far = Math.max(far, dist(c));
  const front = p * (far + 1.2);
  for (const c of fire.cells) {
    const since = front - dist(c);
    if (since > 0) flash(ctx, layout, c, 0.7 * Math.max(0, 1 - since / 2.2), '#EFFFFB');
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#FFFFFF';
  if (fire.special === 'moonstone') {
    ctx.lineWidth = 2;
    fire.cells.forEach((c, k) => {
      const reach = Math.min(1, Math.max(0, p * 1.6 - (0.5 * k) / Math.max(1, fire.cells.length)));
      if (reach <= 0) return;
      ctx.globalAlpha = 0.9 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (colOf(c) - colOf(fire.at)) * s * reach, cy + (rowOf(c) - rowOf(fire.at)) * s * reach);
      ctx.stroke();
    });
  } else if (fire.special === 'whirlpool') {
    ctx.lineWidth = s * 0.09;
    ctx.globalAlpha = 1 - p * p;
    const r = s * (0.4 + (far + 0.4) * p);
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1 - arm * 0.16), p * 7 + arm * 2.1, p * 7 + arm * 2.1 + 1.5);
      ctx.stroke();
    }
  } else {
    // Foam heads racing away from the wave, only in the directions it really sweeps.
    ctx.globalAlpha = 1 - 0.6 * p;
    ctx.lineWidth = s * 0.1;
    const reach = front * s;
    const row = fire.cells.some((c) => rowOf(c) === rowOf(fire.at) && c !== fire.at);
    const col = fire.cells.some((c) => colOf(c) === colOf(fire.at) && c !== fire.at);
    const heads: Array<[number, number]> = [];
    if (row) heads.push([1, 0], [-1, 0]);
    if (col) heads.push([0, 1], [0, -1]);
    for (const [dx, dy] of heads) {
      const hx = cx + dx * reach;
      const hy = cy + dy * reach;
      const facing = Math.atan2(dy, dx);
      ctx.beginPath();
      ctx.arc(hx - dx * s * 0.4, hy - dy * s * 0.4, s * 0.42, facing - 0.9, facing + 0.9);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** A wavy arrow running along the row while it drifts. */
export function paintDrift(ctx: CanvasRenderingContext2D, layout: BoardLayout, row: number, dir: number, p: number): void {
  const { x, y, cell: s, w } = layout;
  const cy = y + (row + 0.5) * s;
  const span = w * 0.42;
  const lead = dir > 0 ? x + (w + span) * p : x + w - (w + span) * p;
  ctx.globalAlpha = 0.85 * Math.sin(p * Math.PI);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [color, width] of [[CURRENT_INK, 7], [CURRENT_COLOR, 4]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const px = lead - dir * span * (1 - k / 24);
      const py = cy + Math.sin((k / 24) * TAU * 1.5) * s * 0.12 * (1 - k / 24);
      if (k) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.moveTo(lead - dir * s * 0.2, cy - s * 0.18);
    ctx.lineTo(lead, cy);
    ctx.lineTo(lead - dir * s * 0.2, cy + s * 0.18);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The frame glows one step warmer per chain. `heat` is 0 to 1. */
export function paintGlow(ctx: CanvasRenderingContext2D, layout: BoardLayout, chain: number, heat: number): void {
  if (heat <= 0 || chain < 2) return;
  const color = ['#FFE08A', '#FFC24D', '#FF9F43', '#FF7B54', '#FF5C7A'][Math.min(4, chain - 2)];
  ctx.globalAlpha = heat;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(layout.x - 3, layout.y - 3, layout.w + 6, layout.h + 6, 9);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function paintWon(ctx: CanvasRenderingContext2D, layout: BoardLayout, p: number): void {
  const cx = layout.x + layout.w / 2;
  const cy = layout.y + layout.h / 2;
  ctx.globalAlpha = 0.8 * (1 - p);
  ctx.strokeStyle = '#FFF6D0';
  for (const lag of [0, 0.22]) {
    const q = p - lag;
    if (q <= 0) continue;
    ctx.lineWidth = layout.cell * 0.35 * (1 - q);
    ctx.beginPath();
    ctx.arc(cx, cy, q * layout.h * 0.75, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Tide's out: the board dims a little and the water rises 4 px. `p` stays at 1 while the board is lost. */
export function paintLost(ctx: CanvasRenderingContext2D, layout: BoardLayout, p: number, night: boolean): void {
  ctx.globalAlpha = p;
  ctx.fillStyle = night ? 'rgba(4,16,22,0.42)' : 'rgba(16,56,70,0.3)';
  ctx.fillRect(layout.x, layout.y, layout.w, layout.h);
  ctx.fillStyle = 'rgba(111,195,207,0.85)';
  ctx.fillRect(layout.x, layout.y + layout.h - 4 * p, layout.w, 4 * p);
  ctx.globalAlpha = 1;
}

/** The selection ring, or (dashed, dark on light) the keyboard cursor. */
export function paintRing(ctx: CanvasRenderingContext2D, layout: BoardLayout, cell: number, kind: 'selected' | 'cursor'): void {
  const { x, y, cell: s } = layout;
  const px = x + colOf(cell) * s;
  const py = y + rowOf(cell) * s;
  const inset = kind === 'selected' ? 1.5 : 0;
  for (const [color, width] of [['#1B2B33', 5.5], [kind === 'selected' ? '#FFE27A' : '#FFFFFF', 3]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (kind === 'cursor') ctx.setLineDash([s * 0.2, s * 0.14]);
    ctx.beginPath();
    ctx.roundRect(px + inset, py + inset, s - inset * 2, s - inset * 2, s * 0.24);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

export const fleckColors = (bits: number): string[] => {
  const glass = glassOf(bits);
  if (glass < 0) return ['#DDE8FF', '#FFFFFF'];
  const token = SEA_TOKENS[SG_GLASS[glass]];
  return [token.fill, token.shade, '#FFFFFF'];
};

export const boardArea = (w: number): number => ((w - 12) / SG_COLS) * SG_ROWS + 12;
