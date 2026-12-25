// A small well: the echo beside a sprint, the partner's well in a duel, the shared well on the lobby.

import { drawPlankCell, drawWater } from '@/kits/arcade-board-kit';
import { TONES, cellsOf, toneOf, type Piece } from '../pieces';
import { CELL_COUNT, COLS, VISIBLE_ROWS } from '../rules';
import type { Colors } from './well';

/** Mini wells show the 14 visible rows and one row of water bed. */
export const MINI_ROWS = VISIBLE_ROWS + 1;

export interface MiniPicture {
  cells: Uint8Array;
  tide: number;
  piece: Piece | null;
}

/** Draws at (x, y) with whole-pixel-friendly cells; the frame reaches 2 px outside. */
export function drawMini(
  ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, pic: MiniPicture, c: Colors, frame: string, timeMs: number,
): void {
  const w = cell * COLS;
  const h = cell * MINI_ROWS;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 5);
  ctx.fillStyle = c['surface-2'];
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = frame;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const top = (row: number): number => y + (VISIBLE_ROWS - 1 - row - pic.tide) * cell;
  const waterY = y + (VISIBLE_ROWS - pic.tide) * cell;
  drawWater(ctx, { x, y: waterY, w, h: y + h - waterY }, timeMs);
  for (let i = 0; i < CELL_COUNT; i++) {
    const tone = pic.cells[i];
    if (tone) drawPlankCell(ctx, x + (i % COLS) * cell, top(Math.floor(i / COLS)), cell, TONES[tone] || 'pale');
  }
  if (pic.piece) {
    const flat = cellsOf(pic.piece.kind, pic.piece.rot);
    const tone = TONES[toneOf(pic.piece.kind)] || 'pale';
    for (let i = 0; i < flat.length; i += 2) {
      drawPlankCell(ctx, x + (pic.piece.x + flat[i]) * cell, top(pic.piece.y + flat[i + 1]), cell, tone);
    }
  }
  ctx.restore();
}

export function emptyMini(): MiniPicture {
  return { cells: new Uint8Array(CELL_COUNT), tide: 0, piece: null };
}
