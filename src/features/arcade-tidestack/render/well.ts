// The well: frame, water, stack, rope, falling piece, ripple outline and the otter. The painter keeps everything that
// is only for show (the sliding tide, flashes, splinters); the simulation never knows about any of it.

import { createParticles } from '@/core/gamekit';
import {
  drawArcadeOtter, drawBoardFrame, drawWater, isCalmEffects, otterFrame, particleBudget, shakeOffset, shakeSpec,
  type OtterColors, type OtterPose,
} from '@/kits/arcade-board-kit';
import { TONES, cellsOf, toneOf, type Piece, type PieceKind } from '../pieces';
import { CELL_COUNT, COLS, ROWS, VISIBLE_ROWS } from '../rules';
import type { SimEvent } from '../sim';
import type { SwellEntry } from '../swell';
import { LAYOUT_ROWS, screenRowY, type Scene } from './layout';
import type { MiniPicture } from './mini';
import { drawPlank } from './plank';
import { drawSide } from './side';

export const COLOR_NAMES = [
  'ink', 'ink-2', 'surface', 'surface-2', 'line', 'line-strong', 'accent', 'accent-ink', 'bg', 'play',
] as const;
export type Colors = Record<(typeof COLOR_NAMES)[number], string>;

/** Fonts and sizes, worked out once per resize. */
export interface Look {
  label: number;
  font: string;
  fontBig: string;
  calm: boolean;
}

export interface EchoPicture extends MiniPicture {
  label: string;
  score: string;
  color: string;
}

/** What to draw. One mutable object per screen, refilled each frame. */
export interface Picture {
  cells: Uint8Array;
  tide: number;
  piece: Piece | null;
  landing: number;
  next: readonly PieceKind[];
  nextCount: number;
  nextOwners: readonly string[] | null;
  pocket: PieceKind | null;
  pocketUsed: boolean;
  bagLeft: readonly PieceKind[];
  pearlBag: boolean;
  /** 0–1: how far the tide timer has run. */
  gauge: number;
  gaugeSeconds: number;
  gaugeWarn: boolean;
  waiting: number;
  rail: readonly SwellEntry[] | null;
  echo: EchoPicture | null;
}

export function emptyPicture(): Picture {
  return {
    cells: new Uint8Array(CELL_COUNT), tide: 0, piece: null, landing: 0, next: [], nextCount: 0, nextOwners: null,
    pocket: null, pocketUsed: false, bagLeft: [], pearlBag: false, gauge: 0, gaugeSeconds: 0, gaugeWarn: false, waiting: 0,
    rail: null, echo: null,
  };
}

const FLASH_MS = 100;
const SETTLE_MS = 130;
const SPLINTERS = ['#E9D2A6', '#D9A441', '#B5623A', '#8A9A4B'] as const;
const WAVE = ['#3E9FB8', '#7FCBD8', '#CDEFF2'] as const;
const DASH = [5, 4];
const NONE: number[] = [];

export interface Painter {
  /** Tell the painter what just happened. `scene` places the particles. */
  react(events: readonly SimEvent[], pic: Picture, scene: Scene): void;
  tick(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, scene: Scene, pic: Picture, c: Colors, look: Look, otters: readonly OtterColors[]): void;
  pose(pose: OtterPose, ms: number): void;
  /** Dim the well (the run has ended). */
  dim(on: boolean): void;
}

export function createPainter(): Painter {
  const particles = createParticles({ max: 140 });
  const shown = new Uint8Array(CELL_COUNT);
  const flashRow = new Uint8Array(ROWS);
  const settle = new Uint8Array(ROWS);
  let flashAt = -1e9;
  let flashing = false;
  let settleAt = -1e9;
  let tideFrom = 0;
  let tideTo = 0;
  let tideAt = -1e9;
  let shakeAt = -1e9;
  let otterPose: OtterPose = 'float';
  let poseUntil = 0;
  let dimmed = false;
  let dimAt = 0;
  // The falling piece glides a few pixels behind its true place.
  let glideX = 0;
  let glideY = 0;
  let glideKind: PieceKind | null = null;
  // Filled again each frame instead of made anew.
  const water = { x: 0, y: 0, w: 0, h: 0 };
  const swim: { frame: 0 | 1; flip: boolean; rotation: number } = { frame: 0, flip: false, rotation: 0 };
  let streak: { x0: number; x1: number; row: number; len: number; at: number } | null = null;

  const tideShown = (now: number): number => {
    const calm = isCalmEffects();
    const ms = calm ? 150 : 300;
    const p = Math.min(1, Math.max(0, (now - tideAt) / ms));
    if (p >= 1) return tideTo;
    const e = calm ? p : tideTo > tideFrom ? 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2 : 1 - (1 - p) ** 2;
    return tideFrom + (tideTo - tideFrom) * e;
  };
  const slideTide = (to: number, now: number): void => {
    if (to === tideTo) return;
    tideFrom = tideShown(now);
    tideTo = to;
    tideAt = now;
  };

  return {
    pose(pose, ms) {
      otterPose = pose;
      poseUntil = performance.now() + ms;
    },
    dim(on) {
      if (on && !dimmed) dimAt = performance.now();
      dimmed = on;
    },
    react(events, pic, scene) {
      const now = performance.now();
      const { board } = scene;
      const { cell } = board;
      for (let e = 0; e < events.length; e++) {
        const ev = events[e];
        if (ev.t === 'spawn' || ev.t === 'pocket') glideKind = null;
        else if (ev.t === 'lock') {
          // Keep the picture from before any clear, so the rows can flash.
          if (flashing) flashing = false;
          let clears = false;
          for (let i = e + 1; i < events.length; i++) if (events[i].t === 'clear') clears = true;
          if (clears) for (let i = 0; i < ev.cells.length; i++) shown[ev.cells[i]] = ev.tone;
          let low = ROWS;
          let left = COLS;
          let right = 0;
          for (let i = 0; i < ev.cells.length; i++) {
            low = Math.min(low, Math.floor(ev.cells[i] / COLS));
            left = Math.min(left, ev.cells[i] % COLS);
            right = Math.max(right, ev.cells[i] % COLS);
          }
          if (ev.dropped > 1) {
            shakeAt = now;
            streak = { x0: left, x1: right + 1, row: low, len: Math.min(ev.dropped, 8), at: now };
            const y = screenRowY(board, low + tideTo) + cell;
            const n = particleBudget(6);
            if (!isCalmEffects()) {
              particles.emit({ x: board.x + left * cell, y, count: n / 2, angle: Math.PI * 1.15, spread: 0.6, speed: [20, 70], life: [0.2, 0.4], size: [2, 4], color: SPLINTERS[0], alpha: 0.7 });
              particles.emit({ x: board.x + (right + 1) * cell, y, count: n / 2, angle: -0.15 * Math.PI, spread: 0.6, speed: [20, 70], life: [0.2, 0.4], size: [2, 4], color: SPLINTERS[0], alpha: 0.7 });
            }
          }
        } else if (ev.t === 'clear') {
          flashRow.fill(0);
          settle.fill(0);
          for (let i = 0; i < ev.rows.length; i++) flashRow[ev.rows[i]] = 1;
          let gone = 0;
          for (let row = 0; row < ROWS; row++) {
            if (flashRow[row]) gone += 1;
            else settle[row - gone] = gone;
          }
          flashing = true;
          flashAt = now;
          if (ev.rows.length >= 3 || ev.cleanRaft) this.pose('cheer', 1100);
          if (!isCalmEffects()) {
            const each = Math.max(3, Math.round(particleBudget(9) / Math.max(1, ev.rows.length / 2)));
            for (let i = 0; i < ev.rows.length; i++) {
              const y = screenRowY(board, ev.rows[i] + tideTo) + cell / 2;
              for (let col = 1; col < COLS; col += 3) {
                particles.emit({
                  x: board.x + (col + 0.5) * cell, y, count: each / 2, speed: [50, 170], gravity: 520, life: [0.45, 0.8],
                  size: [3, 7], color: SPLINTERS, shape: 'square', spin: [-9, 9], radius: cell,
                });
              }
            }
          }
        } else if (ev.t === 'tide' && ev.cause !== 'clear' && ev.cause !== 'bail') {
          if (!isCalmEffects()) {
            const y = screenRowY(board, ev.to - 1);
            for (let i = 0; i < 4; i++) particles.burst('splash', board.x + board.w * (0.14 + i * 0.24), y);
          }
          if (ev.cause === 'swell') this.pose('ouch', 900);
        } else if (ev.t === 'swell-out' && scene.pane && !isCalmEffects()) {
          // A wave rolls out of my well and into theirs.
          const to = scene.pane;
          const x = to.x > board.x ? board.x + board.w : board.x;
          const y = screenRowY(board, 6);
          const dx = to.x + to.w / 2 - x;
          const dy = to.y + to.h / 2 - y;
          const speed = Math.hypot(dx, dy) / 0.5;
          particles.emit({ x, y, count: particleBudget(8 + ev.rows * 5), angle: Math.atan2(dy, dx), spread: 0.35, speed: [speed * 0.8, speed * 1.15], life: [0.4, 0.55], size: [4, 8], color: WAVE, radius: cell });
        } else if (ev.t === 'bail') {
          flashing = false;
          this.pose('dive', 1700);
        }
      }
    },
    tick(dt) {
      particles.update(dt);
    },
    draw(ctx, scene, pic, c, look, otters) {
      const now = performance.now();
      const { board } = scene;
      const { cell } = board;
      const calm = look.calm;

      if (flashing && now - flashAt >= FLASH_MS) {
        flashing = false;
        settleAt = now;
      }
      if (!flashing) {
        shown.set(pic.cells);
        slideTide(pic.tide, now);
      }
      const tide = tideShown(now);

      ctx.save();
      const spec = calm ? null : shakeSpec('small');
      if (spec && now - shakeAt < spec.ms) {
        const o = shakeOffset(spec, now - shakeAt);
        ctx.translate(o.dx * 0.5, Math.abs(o.dy) * 0.7);
      }
      drawBoardFrame(ctx, board, SAND);

      ctx.save();
      ctx.beginPath();
      ctx.rect(board.x, board.y, board.w, board.h);
      ctx.clip();

      // Faint planking behind the stack, so columns can be read at a glance.
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = c.line;
      for (let col = 1; col < COLS; col++) ctx.fillRect(board.x + col * cell - 0.5, board.y, 1, board.h);
      ctx.globalAlpha = 1;

      // Water, then otters, then planks in front of them.
      const waterY = board.y + (LAYOUT_ROWS - 1 - tide) * cell;
      water.x = board.x;
      water.y = waterY;
      water.w = board.w;
      water.h = board.y + board.h - waterY;
      drawWater(ctx, water, now);
      const pose = now < poseUntil ? otterPose : 'float';
      let danger = false;
      for (let i = Math.max(0, (11 - pic.tide) * COLS); i < CELL_COUNT; i++) if (shown[i]) danger = true;
      for (let i = 0; i < otters.length; i++) {
        const size = cell * Math.min(2.1, 1.35 + tide * 0.2);
        const bob = calm ? 0 : Math.sin(now / 620 + i * 2) * cell * 0.07;
        const x = board.x + board.w * (otters.length > 1 ? 0.28 + i * 0.44 : 0.5) + (calm ? 0 : Math.sin(now / 2600 + i * 3) * board.w * (otters.length > 1 ? 0.1 : 0.28));
        const y = Math.min(board.y + board.h - size * 0.36, waterY + size * 0.62) + bob;
        swim.frame = otterFrame(now);
        swim.flip = i === 1 || (!calm && Math.cos(now / 2600) < 0 && otters.length === 1);
        swim.rotation = danger && !calm && pose === 'float' ? Math.sin(now / 60) * 0.06 : 0;
        drawArcadeOtter(ctx, x, y, size, pose, otters[i], swim);
      }

      // The stack.
      const falling = calm ? 1 : Math.min(1, (now - settleAt) / SETTLE_MS);
      const lag = 1 - falling * falling;
      const bright = flashing ? Math.min(1, (now - flashAt) / 40) : 0;
      for (let row = 0; row < ROWS; row++) {
        const up = flashing ? 0 : settle[row] * lag;
        const y = screenRowY(board, row + tide + up);
        if (y + cell < board.y) break;
        for (let col = 0; col < COLS; col++) {
          const tone = shown[row * COLS + col];
          if (tone) drawPlank(ctx, board.x + col * cell, y, cell, TONES[tone] || 'pale', row === 0);
        }
        if (flashing && flashRow[row]) {
          ctx.globalAlpha = bright * 0.92;
          ctx.fillStyle = '#FFFDF6';
          ctx.fillRect(board.x, y, board.w, cell);
          ctx.globalAlpha = 1;
        }
      }

      if (streak && !calm) {
        const age = (now - streak.at) / 180;
        if (age >= 1) streak = null;
        else {
          const y = screenRowY(board, streak.row + tide);
          const h = streak.len * cell * (1 - age);
          ctx.globalAlpha = 0.22 * (1 - age);
          ctx.fillStyle = c.surface;
          ctx.fillRect(board.x + streak.x0 * cell + 2, y - h, (streak.x1 - streak.x0) * cell - 4, h);
          ctx.globalAlpha = 1;
        }
      }

      if (pic.piece) {
        const p = pic.piece;
        drawOutline(ctx, scene, p, pic.landing + tide, c, now, calm);
        if (glideKind !== p.kind) {
          glideKind = p.kind;
          glideX = p.x;
          glideY = p.y + tide;
        }
        const pull = calm ? 1 : 0.45;
        glideX += (p.x - glideX) * pull;
        glideY += (p.y + tide - glideY) * pull;
        const flat = cellsOf(p.kind, p.rot);
        const tone = TONES[toneOf(p.kind)] || 'pale';
        for (let i = 0; i < flat.length; i += 2) {
          const x = board.x + (glideX + flat[i]) * cell;
          const y = screenRowY(board, glideY + flat[i + 1]);
          drawPlank(ctx, x, y, cell, tone);
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
          ctx.globalAlpha = 1;
        }
      }

      // The buffer row above the rope is out of bounds: dim it.
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = c['surface-2'];
      ctx.fillRect(board.x, board.y, board.w, cell);
      ctx.globalAlpha = 1;
      if (dimmed) {
        ctx.globalAlpha = Math.min(0.62, ((now - dimAt) / 250) * 0.62);
        ctx.fillStyle = c.bg;
        ctx.fillRect(board.x, board.y, board.w, board.h);
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      drawRope(ctx, scene, c, danger, now, calm);
      particles.draw(ctx);
      ctx.restore();
      drawSide(ctx, scene, pic, c, look, now);
    },
  };
}
const SAND = { well: 'sand' } as const;

/** The top line: a rope with two buoys. It sways and turns coral when the stack is close. */
function drawRope(ctx: CanvasRenderingContext2D, scene: Scene, c: Colors, danger: boolean, now: number, calm: boolean): void {
  const { board } = scene;
  const y = screenRowY(board, VISIBLE_ROWS - 1);
  const sway = danger && !calm ? Math.sin(now / 170) * 3 : 0;
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    ctx.moveTo(board.x - 4, y);
    ctx.quadraticCurveTo(board.x + board.w * 0.25, y + 3 + sway, board.x + board.w / 2, y);
    ctx.quadraticCurveTo(board.x + board.w * 0.75, y - 3 - sway, board.x + board.w + 4, y);
    ctx.lineWidth = pass ? 2.5 : 5;
    ctx.strokeStyle = pass ? (danger ? c.accent : c['line-strong']) : c.surface;
    ctx.stroke();
  }
  for (let i = 0; i < 2; i++) {
    const x = i ? board.x + board.w + 3 : board.x - 3;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = c.accent;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.surface;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5.5, y);
    ctx.lineTo(x + 5.5, y);
    ctx.stroke();
  }
}

const inPiece = (flat: readonly number[], x: number, y: number): boolean => {
  for (let i = 0; i < flat.length; i += 2) if (flat[i] === x && flat[i + 1] === y) return true;
  return false;
};

/** One side of the outline: a small wave from corner to corner. */
function edge(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, cell: number, wave: number): void {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const nx = ((y1 - y0) / cell) * wave;
  const ny = ((x0 - x1) / cell) * wave;
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + mx) / 2 + nx * 2, (y0 + my) / 2 + ny * 2, mx, my);
  ctx.quadraticCurveTo((mx + x1) / 2 - nx * 2, (my + y1) / 2 - ny * 2, x1, y1);
}

/** Where a drop would land: a wavy dashed outline, no fill. */
function drawOutline(ctx: CanvasRenderingContext2D, scene: Scene, p: Piece, screenY: number, c: Colors, now: number, calm: boolean): void {
  const { board } = scene;
  const { cell } = board;
  const flat = cellsOf(p.kind, p.rot);
  const wave = Math.max(1.5, cell * 0.07);
  ctx.beginPath();
  for (let i = 0; i < flat.length; i += 2) {
    const fx = flat[i];
    const fy = flat[i + 1];
    const x = board.x + (p.x + fx) * cell;
    const y = screenRowY(board, screenY + fy);
    if (!inPiece(flat, fx, fy + 1)) edge(ctx, x, y + 1, x + cell, y + 1, cell, wave);
    if (!inPiece(flat, fx, fy - 1)) edge(ctx, x, y + cell - 1, x + cell, y + cell - 1, cell, wave);
    if (!inPiece(flat, fx - 1, fy)) edge(ctx, x + 1, y, x + 1, y + cell, cell, wave);
    if (!inPiece(flat, fx + 1, fy)) edge(ctx, x + cell - 1, y, x + cell - 1, y + cell, cell, wave);
  }
  ctx.lineCap = 'round';
  ctx.setLineDash(DASH);
  ctx.lineDashOffset = calm ? 0 : -now / 60;
  ctx.lineWidth = 4;
  ctx.strokeStyle = c.surface;
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.ink;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.setLineDash(NONE);
}
