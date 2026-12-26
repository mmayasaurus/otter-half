// One plank cell, as the kit paints it, plus a thin rim for the tones that would sink into the board. The kit's planks
// have the same colours in both themes: tar all but disappears in the night well, pale wood and pearl in the day sand.
// The rim is what makes a cell countable, so it keeps 3:1 against every ground a plank is drawn on (plank.test.ts).

import { onThemeChange } from '@/core/gamekit';
import { boardTheme, drawPlankCell, type PlankTone } from '@/kits/arcade-board-kit';

type Theme = ReturnType<typeof boardTheme>;

export const RIMS: Readonly<Record<Theme, Partial<Readonly<Record<PlankTone, string>>>>> = {
  day: { pale: '#8C6D34', pearl: '#7F6F98' },
  night: { tar: '#A3958D', russet: '#DD8A62' },
};

// Asked for once per theme, not once per cell.
let theme: Theme | null = null;
onThemeChange(() => {
  theme = null;
});

/** Reused, so that a frame full of planks allocates nothing. */
const opts = { wet: false, alpha: 1 };

export function drawPlank(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, tone: PlankTone, wet = false, alpha = 1): void {
  opts.wet = wet;
  opts.alpha = alpha;
  drawPlankCell(ctx, x, y, cell, tone, opts);
  const rim = RIMS[(theme ??= boardTheme())][tone];
  if (!rim) return;
  const width = Math.max(0.75, Math.min(1.5, cell * 0.05));
  const inset = cell * 0.04 + width / 2;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.strokeStyle = rim;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, cell - inset * 2, cell - inset * 2, cell * 0.14);
  ctx.stroke();
  ctx.globalAlpha = before;
}
