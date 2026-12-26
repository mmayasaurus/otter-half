// A small well: the echo beside a sprint, the partner's well in a duel, the shared well on the lobby.

import { drawWater } from '@/kits/arcade-board-kit';
import { TONES, cellsOf, toneOf, type Piece } from '../pieces';
import { CELL_COUNT, COLS, VISIBLE_ROWS } from '../rules';
import { drawPlank } from './plank';
import type { Colors } from './well';

/** Mini wells show the 14 visible rows and one row of water bed. */
export const MINI_ROWS = VISIBLE_ROWS + 1;

export interface MiniPicture {
  cells: Uint8Array;
  tide: number;
  piece: Piece | null;
}

const water = { x: 0, y: 0, w: 0, h: 0 };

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
  const row0 = y + (VISIBLE_ROWS - 1 - pic.tide) * cell;
  const waterY = y + (VISIBLE_ROWS - pic.tide) * cell;
  water.x = x;
  water.y = waterY;
  water.w = w;
  water.h = y + h - waterY;
  drawWater(ctx, water, timeMs);
  for (let i = 0; i < CELL_COUNT; i++) {
    const tone = pic.cells[i];
    if (tone) drawPlank(ctx, x + (i % COLS) * cell, row0 - Math.floor(i / COLS) * cell, cell, TONES[tone] || 'pale');
  }
  if (pic.piece) {
    const flat = cellsOf(pic.piece.kind, pic.piece.rot);
    const tone = TONES[toneOf(pic.piece.kind)] || 'pale';
    for (let i = 0; i < flat.length; i += 2) {
      drawPlank(ctx, x + (pic.piece.x + flat[i]) * cell, row0 - (pic.piece.y + flat[i + 1]) * cell, cell, tone);
    }
  }
  ctx.restore();
}

export function emptyMini(): MiniPicture {
  return { cells: new Uint8Array(CELL_COUNT), tide: 0, piece: null };
}
