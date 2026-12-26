// The two scene pieces behind a board: the travelling water band and the driftwood frame with its well.

import { isCalmEffects } from './juice';
import { type BoardLayout } from './layout';
import { FRAME_COLORS, WATER_COLORS, lighten, withAlpha, type BoardTheme } from './palette';
import { boardTheme, contextScale, getSprite, roundRectPath, type Ctx2D } from './sprites';

const TAU = Math.PI * 2;
const SAMPLE_PX = 8;

/** One gradient per context and theme, from 0 to 1, stretched over the band when it is filled: none is made per frame. */
const waterFills = new WeakMap<CanvasRenderingContext2D, Partial<Record<BoardTheme, CanvasGradient>>>();

function waterFill(ctx: CanvasRenderingContext2D, theme: BoardTheme): CanvasGradient {
  let fills = waterFills.get(ctx);
  if (!fills) waterFills.set(ctx, (fills = {}));
  let fill = fills[theme];
  if (!fill) {
    fill = ctx.createLinearGradient(0, 0, 0, 1);
    fill.addColorStop(0, WATER_COLORS[theme].top);
    fill.addColorStop(1, WATER_COLORS[theme].bottom);
    fills[theme] = fill;
  }
  return fill;
}

/**
 * A band of water filling `rect`, with a travelling wave along its top edge. Animated and drawn directly (not
 * cached). Under calm effects `timeMs` is ignored and the still t = 0 frame is drawn.
 */
export function drawWater(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  timeMs: number,
  opts?: { alpha?: number },
): void {
  const { x, y, w, h } = rect;
  if (!(w > 0) || !(h > 0)) return;
  const alpha = opts?.alpha ?? 1;
  if (!(alpha > 0)) return;
  const t = isCalmEffects() || !Number.isFinite(timeMs) ? 0 : timeMs;
  const A = Math.min(4, h * 0.15);
  const steps = Math.max(1, Math.ceil(w / SAMPLE_PX));

  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.beginPath();
  ctx.rect(x, y - 2 * A, w, h + 2 * A);
  ctx.clip();

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const dx = Math.min(w, i * SAMPLE_PX);
    const wy = y + A + A * Math.sin(TAU * (dx / 64 + t / 4000));
    if (i === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x + dx, wy);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  // The path is already placed; only the gradient follows this transform.
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(1, h);
  ctx.fillStyle = waterFill(ctx, boardTheme());
  ctx.fill();
  ctx.restore();

  // A second, paler crest just under the surface, travelling the other way.
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const dx = Math.min(w, i * SAMPLE_PX);
    const cy = y + A * 2.6 + A * 0.6 * Math.sin(TAU * (dx / 40 - t / 2800));
    if (i === 0) ctx.moveTo(x, cy);
    else ctx.lineTo(x + dx, cy);
  }
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.stroke();

  // Three short glints drifting along the upper third, wrapping around.
  if (h >= 14) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    const span = w + 28;
    const drift = (t / 1000) * 12;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const start = ((((i + 0.35) / 3) * span + drift * (i === 1 ? 0.8 : 1)) % span + span) % span - 14;
      const gy = y + A * 2 + Math.max(3, h * (0.16 + i * 0.075));
      ctx.moveTo(x + start, gy);
      ctx.lineTo(x + start + 10 + i * 2, gy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The frame reaches this far outside the cell area on every side. */
const MARGIN = 10;
const BORDER = 6;
const FRAME_LIMIT = 4;

function paintFrame(
  ctx: Ctx2D, scale: number, w: number, h: number, cell: number, hex: boolean,
  well: 'sand' | 'water' | 'deck', theme: BoardTheme,
): void {
  const c = FRAME_COLORS[theme];
  ctx.scale(scale, scale);
  const ox = MARGIN - BORDER;
  const ow = w + BORDER * 2;
  const oh = h + BORDER * 2;

  // The opaque well covers the middle, so shadow and wood are filled as rings: on a full-size board that saves
  // painting several screenfuls of pixels nobody sees.
  const fillRing = () => {
    ctx.rect(MARGIN + 2, MARGIN + 2, w - 4, h - 4);
    ctx.fill('evenodd');
  };

  // Soft drop shadow: a few stacked translucent outlines (no canvas blur, which is slow on some phones).
  for (let i = 4; i >= 1; i--) {
    roundRectPath(ctx, ox - i * 0.8, ox - i * 0.6 + 1, ow + i * 1.6, oh + i * 1.6, 14 + i * 0.8);
    ctx.fillStyle = `rgba(24, 16, 4, ${theme === 'day' ? 0.055 : 0.12})`;
    fillRing();
  }

  // Driftwood border.
  const wood = ctx.createLinearGradient(0, ox, 0, ox + oh);
  wood.addColorStop(0, lighten(c.wood, theme === 'day' ? 0.18 : 0.08));
  wood.addColorStop(0.5, c.wood);
  wood.addColorStop(1, c.woodDark);
  roundRectPath(ctx, ox, ox, ow, oh, 14);
  ctx.fillStyle = wood;
  fillRing();
  roundRectPath(ctx, ox + 0.5, ox + 0.5, ow - 1, oh - 1, 13.5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = c.woodDark;
  ctx.stroke();

  // The well. Its corner radius stays small so it never bites into a corner cell.
  ctx.save();
  roundRectPath(ctx, MARGIN - 1, MARGIN - 1, w + 2, h + 2, 5);
  ctx.clip();
  if (well === 'water') {
    const water = ctx.createLinearGradient(0, MARGIN, 0, MARGIN + h);
    water.addColorStop(0, WATER_COLORS[theme].top);
    water.addColorStop(1, WATER_COLORS[theme].bottom);
    ctx.fillStyle = water;
    ctx.fillRect(MARGIN - 1, MARGIN - 1, w + 2, h + 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const rows = Math.max(1, Math.floor(h / 46));
    for (let r = 0; r < rows; r++) {
      const gy = MARGIN + 23 + r * 46;
      for (let gx = MARGIN + 14 + (r % 2) * 38; gx + 18 < MARGIN + w; gx += 76) {
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + 4.5, gy - 3, gx + 9, gy);
        ctx.quadraticCurveTo(gx + 13.5, gy + 3, gx + 18, gy);
      }
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = well === 'deck' ? c.deck : c.sand;
    ctx.fillRect(MARGIN - 1, MARGIN - 1, w + 2, h + 2);
    if (well === 'deck' && !hex && cell > 0) {
      ctx.strokeStyle = withAlpha(c.seam, theme === 'day' ? 0.55 : 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gy = cell; gy < h - 1; gy += cell) {
        ctx.moveTo(MARGIN, MARGIN + gy);
        ctx.lineTo(MARGIN + w, MARGIN + gy);
      }
      ctx.stroke();
    }
  }
  // The frame's shade falling into the well.
  const shade = ctx.createLinearGradient(0, MARGIN - 1, 0, MARGIN + 7);
  shade.addColorStop(0, 'rgba(24, 16, 4, 0.22)');
  shade.addColorStop(1, 'rgba(24, 16, 4, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(MARGIN - 1, MARGIN - 1, w + 2, 8);
  ctx.restore();

  // A rope knot at each corner: a two-tone coil.
  const near = ox + 4.5;
  for (const kx of [near, ox + ow - 4.5]) {
    for (const ky of [near, ox + oh - 4.5]) {
      ctx.beginPath();
      ctx.arc(kx, ky, 5.5, 0, TAU);
      ctx.fillStyle = c.woodDark;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(kx, ky, 4, 0, TAU);
      ctx.fillStyle = lighten(c.wood, theme === 'day' ? 0.42 : 0.22);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = c.woodDark;
      ctx.beginPath();
      ctx.arc(kx, ky, 2.1, 0.5, TAU - 0.4);
      ctx.lineTo(kx + 0.2, ky);
      ctx.stroke();
    }
  }
}

/**
 * Draw the driftwood frame and its well behind the cells of `layout`. It reaches 10 px outside the cell area,
 * so leave that margin. A hex layout gets a frame around its bounding box.
 */
export function drawBoardFrame(
  ctx: CanvasRenderingContext2D,
  layout: BoardLayout,
  opts?: { well?: 'sand' | 'water' | 'deck' },
): void {
  const w = Math.round(layout.w);
  const h = Math.round(layout.h);
  if (!(w > 0) || !(h > 0)) return;
  const well = opts?.well ?? 'sand';
  const theme = boardTheme();
  // Half steps of the pixel ratio, at most 2, so a scale tween reuses its sprite.
  const scale = Math.min(2, Math.max(1, Math.ceil(contextScale(ctx) * 2 - 0.01) / 2));
  const fullW = w + MARGIN * 2;
  const fullH = h + MARGIN * 2;
  const image = getSprite(
    `frame|${w}x${h}|${well}|${well === 'deck' ? layout.cell : 0}|${scale}|${theme}`,
    fullW * scale,
    fullH * scale,
    (c) => paintFrame(c, scale, w, h, layout.cell, layout.hex, well, theme),
    'frame',
    FRAME_LIMIT,
  );
  ctx.drawImage(image, layout.x - MARGIN, layout.y - MARGIN, fullW, fullH);
}
