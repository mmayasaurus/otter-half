// A tiny static thumbnail of a packed board, for lobbies, result cards and feed cards. Flat rectangles only;
// it draws once per change (no loop) and never throws on a bad string.

import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { onThemeChange } from '@/core/gamekit';
import type { GridSize } from '../grid';
import { tryUnpackCells, type BitsPerCell } from '../pack';
import { FRAME_COLORS, PLANK_COLORS, SEA_TOKENS, lighten, withAlpha, type BoardTheme, type PlankTone, type SeaTokenId } from '../palette';
import { boardTheme, cappedPixelRatio } from '../sprites';

/** What one cell value looks like: nothing, a CSS colour, a sea token's fill or a plank tone. */
export type PreviewSwatch = null | string | { token: SeaTokenId } | { plank: PlankTone };

export interface PackedBoardPreviewProps {
  packed: string;
  bits: BitsPerCell;
  size: GridSize;
  /** palette[value]; values beyond its end draw as empty. */
  palette: readonly PreviewSwatch[];
  /** CSS px. Default 96. */
  width?: number;
  /** Required: what the picture shows, e.g. "Shared deck, 23 planks placed". */
  label: string;
  className?: string;
}

/**
 * The colour a swatch is painted in. Flat squares have no grain or bevel to lean on, so the one tone per theme that
 * matches the empty board, pearl by day and tar by night, is shifted until its cells show.
 */
export function swatchColor(swatch: PreviewSwatch | undefined, theme: BoardTheme = 'day'): string | null {
  if (swatch === null || swatch === undefined) return null;
  if (typeof swatch === 'string') return swatch;
  if ('token' in swatch) return SEA_TOKENS[swatch.token]?.fill ?? null;
  const plank = PLANK_COLORS[swatch.plank];
  if (!plank) return null;
  if (theme === 'day' && swatch.plank === 'pearl') return plank.dark;
  if (theme === 'night' && swatch.plank === 'tar') return lighten(plank.base, 0.24);
  return plank.base;
}

export function PackedBoardPreview({ packed, bits, size, palette, width = 96, label, className }: PackedBoardPreviewProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useSyncExternalStore(onThemeChange, boardTheme, () => 'day' as const);
  const { cols, rows } = size;
  const cell = Math.max(2, Math.floor(width / cols));
  const cssW = Math.max(width, cols * cell);
  const cssH = rows * cell;
  // Callers usually write the palette inline, so compare its colours rather than its identity.
  const colors = palette.map((swatch) => swatchColor(swatch, theme));
  const colorKey = JSON.stringify(colors);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = cappedPixelRatio();
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = withAlpha(FRAME_COLORS[theme].sand, 0.6);
    ctx.fillRect(0, 0, cssW, cssH);
    const cells = tryUnpackCells(packed, bits, cols * rows);
    if (!cells) return;
    const paints = JSON.parse(colorKey) as Array<string | null>;
    const left = Math.floor((cssW - cols * cell) / 2);
    for (let i = 0; i < cells.length; i++) {
      const color = paints[cells[i]!];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(left + (i % cols) * cell + 0.5, Math.floor(i / cols) * cell + 0.5, cell - 1, cell - 1);
    }
  }, [packed, bits, cols, rows, cell, cssW, cssH, colorKey, theme]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className={`rounded-md border-2 border-line ${className ?? ''}`}
      style={{ width: cssW, height: cssH, boxSizing: 'content-box', display: 'inline-block', flexShrink: 0 }}
    />
  );
}
