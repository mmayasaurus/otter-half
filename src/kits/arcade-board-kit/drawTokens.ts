// Sea tokens on canvas: tumbled glass, bubbles and flat discs. Every call is a cached-sprite blit; gradients
// and paths run only when a sprite is first created.

import { bubbleUnderlay, lighten, withAlpha, SEA_TOKENS, type SeaTokenId } from './palette';
import { cappedPixelRatio, getSprite, ladderSize, roundRectPath, spriteSizeFor, type Ctx2D } from './sprites';

export type TokenStyle = 'glass' | 'bubble' | 'flat';

/** Below this drawn size the glyph is left out by default (a glyph under about 10 px is noise). */
const GLYPH_MIN_SIZE = 18;
/** The glyph's nominal circle (diameter 74 of its 100 box) is scaled to this fraction of the token. */
const GLYPH_SCALE = 0.56;

const glyphs = new Map<string, Path2D>();
function glyphPath(id: SeaTokenId): Path2D {
  let path = glyphs.get(id);
  if (!path) {
    path = new Path2D(SEA_TOKENS[id].glyphPath);
    glyphs.set(id, path);
  }
  return path;
}

function fillGlyph(ctx: Ctx2D, id: SeaTokenId, S: number, color: string, alpha: number, dx = 0, dy = 0): void {
  const k = (S * GLYPH_SCALE) / 74;
  ctx.save();
  ctx.translate(S / 2 + dx, S / 2 + dy);
  ctx.scale(k, k);
  ctx.translate(-50, -50);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fill(glyphPath(id));
  ctx.restore();
}

function paintGlass(ctx: Ctx2D, id: SeaTokenId, S: number, glyph: boolean): void {
  const t = SEA_TOKENS[id];
  const inset = S * 0.04;
  const side = S - inset * 2;
  const radius = S * 0.3;

  const body = ctx.createLinearGradient(inset, inset, S - inset, S - inset);
  body.addColorStop(0, lighten(t.fill, 0.12));
  body.addColorStop(0.5, t.fill);
  body.addColorStop(1, t.shade);
  roundRectPath(ctx, inset, inset, side, side, radius);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, inset, inset, side, side, radius);
  ctx.clip();
  // Frosted crescent along the top-left edge: a pale pebble shape with a darker one bitten out of it.
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  roundRectPath(ctx, inset + S * 0.05, inset + S * 0.05, side * 0.8, side * 0.8, radius * 0.85);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = body;
  roundRectPath(ctx, inset + S * 0.11, inset + S * 0.12, side, side, radius * 0.9);
  ctx.fill();
  ctx.restore();

  // Inner rim, one device pixel.
  roundRectPath(ctx, inset + 0.5, inset + 0.5, side - 1, side - 1, radius - 0.5);
  ctx.lineWidth = 1;
  ctx.strokeStyle = withAlpha(lighten(t.fill, 0.25), 0.6);
  ctx.stroke();

  if (glyph) {
    fillGlyph(ctx, id, S, t.shade, 0.4, 1, 1);
    fillGlyph(ctx, id, S, t.ink, 0.9);
  }
}

function paintBubble(ctx: Ctx2D, id: SeaTokenId, S: number, glyph: boolean): void {
  const t = SEA_TOKENS[id];
  const c = S / 2;
  const rim = S * 0.05;
  const r = S * 0.46 - rim / 2;

  const body = ctx.createRadialGradient(c - S * 0.15, c - S * 0.15, S * 0.04, c, c, r);
  body.addColorStop(0, withAlpha(t.fill, 0.55));
  body.addColorStop(1, withAlpha(t.fill, 0.95));
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(bubbleUnderlay(id), 0.7);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = rim;
  ctx.strokeStyle = t.shade;
  ctx.stroke();

  if (glyph) fillGlyph(ctx, id, S, t.ink, 0.85);

  // One specular ellipse at the upper left and a small secondary dot.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(c - S * 0.2, c - S * 0.22, S * 0.11, S * 0.06, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c + S * 0.24, c + S * 0.22, S * 0.03, 0, Math.PI * 2);
  ctx.fill();
}

function paintFlat(ctx: Ctx2D, id: SeaTokenId, S: number, glyph: boolean): void {
  const t = SEA_TOKENS[id];
  const c = S / 2;
  const rim = S * 0.04;
  ctx.beginPath();
  ctx.arc(c, c, S * 0.46 - rim / 2, 0, Math.PI * 2);
  ctx.fillStyle = t.fill;
  ctx.fill();
  ctx.lineWidth = rim;
  ctx.strokeStyle = t.shade;
  ctx.stroke();
  if (glyph) fillGlyph(ctx, id, S, t.ink, 1);
}

function sprite(id: SeaTokenId, devicePx: number, style: TokenStyle, glyph: boolean): CanvasImageSource {
  // Token colours are the same in both themes, so the theme is not part of the key.
  return getSprite(`token|${id}|${style}|${glyph ? 'g' : '-'}|${devicePx}`, devicePx, devicePx, (ctx, S) => {
    if (style === 'bubble') paintBubble(ctx, id, S, glyph);
    else if (style === 'flat') paintFlat(ctx, id, S, glyph);
    else paintGlass(ctx, id, S, glyph);
  });
}

/**
 * Draw a sea token into the `size x size` box whose top-left corner is (x, y). `style` defaults to 'glass';
 * `glyph` defaults to true from 18 px up; `alpha` multiplies the context's globalAlpha for this blit.
 */
export function drawToken(
  ctx: CanvasRenderingContext2D,
  id: SeaTokenId,
  x: number,
  y: number,
  size: number,
  opts?: { style?: TokenStyle; alpha?: number; glyph?: boolean },
): void {
  if (!(size > 0) || !SEA_TOKENS[id]) return;
  const glyph = opts?.glyph ?? size >= GLYPH_MIN_SIZE;
  const image = sprite(id, spriteSizeFor(ctx, size), opts?.style ?? 'glass', glyph);
  const alpha = opts?.alpha;
  if (alpha === undefined || alpha >= 1) {
    ctx.drawImage(image, x, y, size, size);
    return;
  }
  if (!(alpha > 0)) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(image, x, y, size, size);
  ctx.globalAlpha = before;
}

/** Cached sprite for a token drawn `sizePx` CSS pixels wide (pixel ratio capped at 2). */
export function tokenSprite(id: SeaTokenId, sizePx: number, style: TokenStyle = 'glass'): CanvasImageSource {
  const devicePx = ladderSize(Math.min(256, Math.max(1, sizePx * cappedPixelRatio())));
  return sprite(id, devicePx, style, sizePx >= GLYPH_MIN_SIZE);
}

/** Render sprites ahead of the first frame. */
export function prewarmTokens(ids: readonly SeaTokenId[], sizePx: number, style: TokenStyle = 'glass'): void {
  for (const id of ids) if (SEA_TOKENS[id]) tokenSprite(id, sizePx, style);
}
