// Canvas painting for the playfield. Wood, water and frame come from the board kit; this file adds the ghost, the
// glow on lines about to be finished, emote badges and the little raft section.
import { boardTheme, drawBoardFrame, drawPlankCell, drawWater, type BoardLayout, type PlankTone } from '@/kits/arcade-board-kit';
import { TONES, bundle } from '../logic/bundles';
import { DECK, type Board } from '../logic/deck';

export interface Palette {
  accent: string;
  good: string;
  surface: string;
  ink: string;
  shell: string;
}

export interface GhostView {
  code: number;
  col: number;
  row: number;
  rows: number[];
  cols: number[];
}

export interface BadgeView {
  cell: number;
  emoji: string;
  color: string;
  initial: string;
}

export function cellXY(layout: BoardLayout, index: number): { x: number; y: number } {
  return { x: layout.x + (index % DECK.cols) * layout.cell, y: layout.y + Math.floor(index / DECK.cols) * layout.cell };
}

export function toneAt(value: number): (typeof TONES)[number] {
  return TONES[value - 1] ?? 'honey';
}

/**
 * One plank. Tarred wood is as dark as the deck at night, so there it gets a light rim all the way round.
 */
export function drawWood(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, tone: PlankTone, opts?: { alpha?: number }): void {
  drawPlankCell(ctx, x, y, size, tone, opts);
  if (tone !== 'tar' || boardTheme() !== 'night') return;
  const inset = size * 0.05;
  ctx.save();
  ctx.globalAlpha *= opts?.alpha ?? 1;
  ctx.strokeStyle = 'rgba(190, 177, 169, 0.78)';
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, size - inset * 2, size - inset * 2, size * 0.14);
  ctx.stroke();
  ctx.restore();
}

function gridLines(ctx: CanvasRenderingContext2D, layout: BoardLayout, shift: number, rows: boolean): void {
  ctx.beginPath();
  for (let c = 1; c < DECK.cols; c++) {
    const x = layout.x + c * layout.cell + shift;
    ctx.moveTo(x, layout.y);
    ctx.lineTo(x, layout.y + layout.h);
  }
  for (let r = 1; rows && r < DECK.rows; r++) {
    const y = layout.y + r * layout.cell + shift;
    ctx.moveTo(layout.x, y);
    ctx.lineTo(layout.x + layout.w, y);
  }
  ctx.stroke();
}

/** Column seams, so a mast is as easy to read as a plank (the kit draws the row seams). */
function drawSeams(ctx: CanvasRenderingContext2D, layout: BoardLayout): void {
  ctx.save();
  ctx.lineWidth = 1;
  if (boardTheme() === 'night') {
    // A dark line hardly shows on dark wood: every groove, both ways, also gets a lit edge.
    ctx.strokeStyle = 'rgba(46, 38, 25, 0.8)';
    gridLines(ctx, layout, 0, false);
    ctx.strokeStyle = 'rgba(255, 233, 190, 0.13)';
    gridLines(ctx, layout, 1, true);
  } else {
    ctx.strokeStyle = 'rgba(60, 40, 16, 0.16)';
    gridLines(ctx, layout, 0.5, false);
  }
  ctx.restore();
}

export function drawDeck(
  ctx: CanvasRenderingContext2D, layout: BoardLayout, water: { x: number; y: number; w: number; h: number },
  board: Board, hidden: ReadonlySet<number>, timeMs: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(water.x, water.y, water.w, water.h, 18);
  ctx.clip();
  drawWater(ctx, water, timeMs);
  ctx.restore();
  drawBoardFrame(ctx, layout, { well: 'deck' });
  drawSeams(ctx, layout);
  for (let i = 0; i < board.length; i++) {
    const value = board[i]!;
    if (value === 0 || hidden.has(i)) continue;
    const { x, y } = cellXY(layout, i);
    drawWood(ctx, x, y, layout.cell, toneAt(value));
  }
}

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-3, -5.5);
  ctx.lineTo(-3, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Lines the drop would finish: a warm glow plus an arrow at each end, so it never depends on colour. */
export function drawFinishing(ctx: CanvasRenderingContext2D, layout: BoardLayout, rows: number[], cols: number[], colors: Palette): void {
  if (rows.length + cols.length === 0) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 214, 102, 0.42)';
  for (const r of rows) ctx.fillRect(layout.x, layout.y + r * layout.cell, layout.w, layout.cell);
  for (const c of cols) ctx.fillRect(layout.x + c * layout.cell, layout.y, layout.cell, layout.h);
  ctx.fillStyle = colors.accent;
  ctx.strokeStyle = colors.surface;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  for (const r of rows) {
    const y = layout.y + (r + 0.5) * layout.cell;
    arrow(ctx, layout.x - 5, y, 0);
    arrow(ctx, layout.x + layout.w + 5, y, Math.PI);
  }
  for (const c of cols) {
    const x = layout.x + (c + 0.5) * layout.cell;
    arrow(ctx, x, layout.y - 5, Math.PI / 2);
    arrow(ctx, x, layout.y + layout.h + 5, -Math.PI / 2);
  }
  ctx.restore();
}

export function drawGhost(ctx: CanvasRenderingContext2D, layout: BoardLayout, ghost: GhostView, colors: Palette): void {
  const b = bundle(ghost.code);
  for (const [c, r] of b.cells) {
    drawPlankCell(ctx, layout.x + (ghost.col + c) * layout.cell, layout.y + (ghost.row + r) * layout.cell, layout.cell, b.tone, { ghost: true });
  }
  drawFinishing(ctx, layout, ghost.rows, ghost.cols, colors);
}

/** A bundle at any pixel position and scale. `loose` marks one that would not land anywhere. */
export function drawBundle(
  ctx: CanvasRenderingContext2D, code: number, x: number, y: number, cell: number,
  opts: { alpha?: number; loose?: boolean; shadow?: number } = {},
): void {
  const b = bundle(code);
  const alpha = opts.loose ? 0.6 : opts.alpha ?? 1;
  if (opts.shadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(24, 16, 4, 0.22)';
    for (const [c, r] of b.cells) {
      ctx.beginPath();
      ctx.roundRect(x + c * cell + 2, y + r * cell + opts.shadow, cell - 2, cell, 6);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const [c, r] of b.cells) drawWood(ctx, x + c * cell, y + r * cell, cell, b.tone, { alpha });
  if (!opts.loose) return;
  ctx.save();
  ctx.beginPath();
  for (const [c, r] of b.cells) ctx.rect(x + c * cell + 1, y + r * cell + 1, cell - 2, cell - 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(43, 33, 24, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const reach = (b.w + b.h) * cell;
  for (let d = -b.h * cell; d < reach; d += 9) {
    ctx.moveTo(x + d, y + b.h * cell);
    ctx.lineTo(x + d + b.h * cell, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawBadge(ctx: CanvasRenderingContext2D, layout: BoardLayout, badge: BadgeView, colors: Palette): void {
  const { x, y } = cellXY(layout, badge.cell);
  const cx = x + layout.cell / 2;
  const cy = y + layout.cell / 2;
  const radius = Math.min(17, layout.cell * 0.4);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = colors.surface;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = badge.color;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colors.ink;
  ctx.font = `${Math.round(radius * 1.1)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.fillText(badge.emoji, cx, cy + 1);
  // The author's initial, so the colour is never the only clue.
  const tag = Math.max(6, radius * 0.48);
  ctx.beginPath();
  ctx.arc(cx + radius * 0.82, cy + radius * 0.82, tag, 0, Math.PI * 2);
  ctx.fillStyle = colors.ink;
  ctx.fill();
  ctx.fillStyle = colors.surface;
  ctx.font = `800 ${Math.round(tag * 1.35)}px system-ui, sans-serif`;
  ctx.fillText(badge.initial, cx + radius * 0.82, cy + radius * 0.82 + 0.5);
  ctx.restore();
}

/** One raft section: three planks, two lashings. Centred on (x, y). */
export function drawSection(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number): void {
  const plank = size / 3;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.56, size * 0.8, size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.roundRect(x - size * 0.62, y - size / 2 + i * plank, size * 1.24, plank - 1, plank * 0.4);
    ctx.fillStyle = i === 1 ? '#C98F3A' : '#D9A441';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#7A4F16';
    ctx.stroke();
  }
  ctx.strokeStyle = '#FFF3DC';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const dx of [-0.36, 0.36]) {
    ctx.moveTo(x + size * dx, y - size / 2);
    ctx.lineTo(x + size * dx, y + size / 2);
  }
  ctx.stroke();
  ctx.restore();
}
