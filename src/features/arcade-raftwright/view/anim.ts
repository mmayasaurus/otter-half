// The playfield's animation queue. The rules state is already final when an effect starts: effects only paint over it,
// so nothing here can block a move. With calm effects everything becomes a short fade.
import { drawPlankCell, type BoardLayout } from '@/kits/arcade-board-kit';
import { bundle } from '../logic/bundles';
import { DECK, type Board } from '../logic/deck';
import { cellXY, drawBundle, drawSection, toneAt } from './draw';

export interface Effect {
  start: number;
  ms: number;
  /** `t` is milliseconds since the start (never negative). */
  draw: (ctx: CanvasRenderingContext2D, t: number, layout: BoardLayout) => void;
  /** Deck cells the effect paints itself; the still board leaves them out until `until` ms. */
  hides?: { cells: readonly number[]; until: number };
}

export class EffectQueue {
  private list: Effect[] = [];

  add(...effects: Effect[]): void {
    this.list.push(...effects);
  }

  clear(): void {
    this.list = [];
  }

  /** Drops finished effects; true while something still moves. */
  running(now: number): boolean {
    this.list = this.list.filter((e) => now < e.start + e.ms);
    return this.list.length > 0;
  }

  hidden(now: number): Set<number> {
    const out = new Set<number>();
    for (const e of this.list) if (e.hides && now < e.start + e.hides.until) for (const c of e.hides.cells) out.add(c);
    return out;
  }

  draw(ctx: CanvasRenderingContext2D, now: number, layout: BoardLayout): void {
    for (const e of this.list) {
      if (now < e.start || now >= e.start + e.ms) continue;
      ctx.save();
      e.draw(ctx, now - e.start, layout);
      ctx.restore();
    }
  }
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

const CALM_MS = 150;
const DROP_MS = 260;
const SETTLE_MS = 90;
const STAGGER_MS = 18;
const SWEEP_MS = 230;
const ROPE_MS = 300;
const LAUNCH_MS = 600;

export interface MoveFx {
  /** The deck just before the bundle landed. */
  before: Board;
  code: number;
  col: number;
  row: number;
  cells: readonly number[];
  rows: readonly number[];
  cols: readonly number[];
  lash: boolean;
  clearSailing: boolean;
  /** Drop it in from above (the partner's move) instead of landing it in place (mine). */
  drop: boolean;
}

function drawPlain(ctx: CanvasRenderingContext2D, layout: BoardLayout, index: number, value: number, alpha = 1): void {
  const { x, y } = cellXY(layout, index);
  drawPlankCell(ctx, x, y, layout.cell, toneAt(value), { alpha });
}

/** How long before the thunk: the partner's bundle needs a moment to fall. */
export function landingDelay(move: Pick<MoveFx, 'drop'>, calm: boolean): number {
  return move.drop && !calm ? DROP_MS : 0;
}

export function moveEffects(move: MoveFx, now: number, calm: boolean): Effect[] {
  const landed = landingDelay(move, calm);
  const tone = bundle(move.code).toneIndex;
  const placed = new Set(move.cells);
  const valueAt = (i: number): number => (placed.has(i) ? tone : move.before[i]!);
  const inRow = new Set(move.rows.flatMap((r) => Array.from({ length: DECK.cols }, (_, c) => r * DECK.cols + c)));
  const inCol = new Set(move.cols.flatMap((c) => Array.from({ length: DECK.rows }, (_, r) => r * DECK.cols + c)));
  const cleared = [...new Set([...inRow, ...inCol])];
  const staying = move.cells.filter((i) => !inRow.has(i) && !inCol.has(i));

  if (calm) {
    return cleared.length === 0 ? [] : [{
      start: now, ms: CALM_MS,
      draw: (ctx, t, layout) => {
        for (const i of cleared) drawPlain(ctx, layout, i, valueAt(i), 1 - t / CALM_MS);
      },
    }];
  }

  const out: Effect[] = [];
  if (landed > 0) {
    out.push({
      start: now, ms: landed, hides: { cells: staying, until: landed },
      draw: (ctx, t, layout) => {
        for (const i of cleared) if (!placed.has(i)) drawPlain(ctx, layout, i, valueAt(i));
        const p = easeInOut(clamp01(t / landed));
        const lift = (1 - p) * layout.cell * 1.6;
        drawBundle(ctx, move.code, layout.x + move.col * layout.cell, layout.y + move.row * layout.cell - lift, layout.cell, {
          alpha: 0.4 + 0.6 * p, shadow: 4 + lift * 0.5,
        });
      },
    });
  }

  // Thunk: the new wood squashes a touch, and a ripple runs along the nearest edge of the deck.
  out.push({
    start: now + landed, ms: SETTLE_MS, hides: { cells: staying, until: SETTLE_MS },
    draw: (ctx, t, layout) => {
      const squash = 1 - 0.08 * Math.sin((Math.PI * t) / SETTLE_MS);
      for (const i of staying) {
        const { x, y } = cellXY(layout, i);
        ctx.save();
        ctx.translate(x + layout.cell / 2, y + layout.cell);
        ctx.scale(2 - squash, squash);
        drawPlankCell(ctx, -layout.cell / 2, -layout.cell, layout.cell, toneAt(tone));
        ctx.restore();
      }
    },
  });
  out.push(ripple(move, now + landed));

  const crossing = new Set(move.lash ? [...inRow].filter((i) => inCol.has(i)) : []);
  if (cleared.length > 0) {
    out.push({
      start: now + landed, ms: STAGGER_MS * DECK.rows + SWEEP_MS,
      draw: (ctx, t, layout) => {
        for (const i of cleared) {
          if (crossing.has(i)) continue;
          const col = i % DECK.cols;
          const row = Math.floor(i / DECK.cols);
          const sideways = inRow.has(i);
          const wait = STAGGER_MS * (sideways ? col : row);
          const p = clamp01((t - wait) / SWEEP_MS);
          const { x, y } = cellXY(layout, i);
          const lift = Math.min(1, p * 4) * 4;
          const slide = easeOut(clamp01((p - 0.2) / 0.8)) * layout.cell * 1.7;
          if (p >= 1) continue;
          drawPlankCell(ctx, sideways ? x + slide : x, sideways ? y - lift : y - lift - slide, layout.cell, toneAt(valueAt(i)), {
            alpha: 1 - clamp01((p - 0.35) / 0.65),
          });
        }
      },
    });
  }
  if (move.lash) out.push(...lashing(move, [...crossing], valueAt, now + landed));
  if (move.clearSailing) out.push(shimmer(now + landed + 200));
  return out;
}

function ripple(move: MoveFx, start: number): Effect {
  const b = bundle(move.code);
  return {
    start, ms: 380,
    draw: (ctx, t, layout) => {
      const midC = move.col + b.w / 2;
      const midR = move.row + b.h / 2;
      const gaps = [midC, DECK.cols - midC, midR, DECK.rows - midR];
      const side = gaps.indexOf(Math.min(...gaps));
      const x = side === 0 ? layout.x - 9 : side === 1 ? layout.x + layout.w + 9 : layout.x + midC * layout.cell;
      const y = side === 2 ? layout.y - 9 : side === 3 ? layout.y + layout.h + 9 : layout.y + midR * layout.cell;
      const p = t / 380;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 * (1 - p)})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const reach = layout.cell * (0.4 + 1.1 * easeOut(p));
      ctx.beginPath();
      if (side < 2) {
        const dx = (side === 0 ? -1 : 1) * p * 7;
        ctx.moveTo(x + dx, y - reach);
        ctx.quadraticCurveTo(x + dx * 2, y, x + dx, y + reach);
      } else {
        const dy = (side === 2 ? -1 : 1) * p * 7;
        ctx.moveTo(x - reach, y + dy);
        ctx.quadraticCurveTo(x, y + dy * 2, x + reach, y + dy);
      }
      ctx.stroke();
    },
  };
}

/** Rope along the row, then the column, a knot, and a raft section that floats up towards the counter. */
function lashing(move: MoveFx, crossing: number[], valueAt: (i: number) => number, start: number): Effect[] {
  const row = move.rows[0]!;
  const col = move.cols[0]!;
  const rope = (ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void => {
    for (const [width, color] of [[6, '#7A4F16'], [3.5, '#F3DDAE']] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  };
  return [
    {
      start, ms: ROPE_MS + 120,
      draw: (ctx, t, layout) => {
        for (const i of crossing) drawPlain(ctx, layout, i, valueAt(i));
        const cx = layout.x + (col + 0.5) * layout.cell;
        const cy = layout.y + (row + 0.5) * layout.cell;
        ctx.lineCap = 'round';
        const a = clamp01(t / (ROPE_MS / 2));
        const b = clamp01((t - ROPE_MS / 2) / (ROPE_MS / 2));
        rope(ctx, layout.x + 4, cy, layout.x + 4 + (layout.w - 8) * easeOut(a), cy);
        if (b > 0) rope(ctx, cx, layout.y + layout.h - 4, cx, layout.y + layout.h - 4 - (layout.h - 8) * easeOut(b));
        const knot = clamp01((t - ROPE_MS) / 120);
        if (knot > 0) {
          ctx.beginPath();
          ctx.arc(cx, cy, layout.cell * 0.24 * (0.5 + 0.5 * easeOut(knot)), 0, Math.PI * 2);
          ctx.fillStyle = '#F3DDAE';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#7A4F16';
          ctx.stroke();
        }
      },
    },
    {
      start: start + ROPE_MS + 120, ms: LAUNCH_MS,
      draw: (ctx, t, layout) => {
        const p = easeInOut(t / LAUNCH_MS);
        const x0 = layout.x + (col + 0.5) * layout.cell;
        const y0 = layout.y + (row + 0.5) * layout.cell;
        const x1 = layout.x + layout.w * 0.62;
        const y1 = -14;
        const bend = layout.cell * 2 * (x0 < x1 ? -1 : 1);
        const x = (1 - p) ** 2 * x0 + 2 * p * (1 - p) * ((x0 + x1) / 2 + bend) + p * p * x1;
        const y = (1 - p) ** 2 * y0 + 2 * p * (1 - p) * ((y0 + y1) / 2) + p * p * y1;
        const bob = Math.sin(t / 60) * 2 * (1 - p);
        drawSection(ctx, x, y + bob, layout.cell * (1.05 - 0.45 * p), p > 0.85 ? (1 - p) / 0.15 : 1);
      },
    },
  ];
}

function shimmer(start: number): Effect {
  const ms = 900;
  return {
    start, ms,
    draw: (ctx, t, layout) => {
      const p = t / ms;
      const reach = layout.w + layout.h;
      const at = -layout.h * 0.5 + p * reach * 1.2;
      const band = ctx.createLinearGradient(layout.x + at, layout.y, layout.x + at + layout.w * 0.5, layout.y + layout.w * 0.5);
      band.addColorStop(0, 'rgba(255, 255, 255, 0)');
      band.addColorStop(0.5, `rgba(255, 255, 255, ${0.5 * Math.sin(Math.PI * p)})`);
      band.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = band;
      ctx.fillRect(layout.x, layout.y, layout.w, layout.h);
    },
  };
}

/** A bundle gliding from where it was let go back to its slot in the tray. */
export function glideEffect(
  code: number, from: { x: number; y: number; cell: number }, to: { x: number; y: number; cell: number }, now: number,
): Effect {
  const ms = 150;
  return {
    start: now, ms,
    draw: (ctx, t) => {
      const p = easeOut(t / ms);
      const mix = (a: number, b: number): number => a + (b - a) * p;
      drawBundle(ctx, code, mix(from.x, to.x), mix(from.y, to.y), mix(from.cell, to.cell));
    },
  };
}
