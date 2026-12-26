// Sprite plumbing shared by every draw* function: which art palette is active, how big a sprite must be for
// the context it is drawn into, and one LRU cache for the whole kit. Nothing here touches the DOM at import
// time; canvases are created lazily on first use.

import { PREF, getPref } from '@/core/prefs';
import { type BoardTheme } from './palette';

/** A 2D context of either an on-screen or an offscreen canvas. */
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type SpriteCanvas = OffscreenCanvas | HTMLCanvasElement;

/** 'day' | 'night' — which art palette is active on this phone (follows the app theme). */
export function boardTheme(): BoardTheme {
  // The shell writes the resolved theme to <html data-theme>; that is the truth when it is present.
  if (typeof document !== 'undefined') {
    const applied = document.documentElement?.dataset?.theme;
    if (applied === 'dark') return 'night';
    if (applied === 'light') return 'day';
  }
  const pref = getPref<string>(PREF.theme, 'system');
  if (pref === 'dark') return 'night';
  if (pref === 'light') return 'day';
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
    }
  } catch {
    /* matchMedia unavailable: fall through to day */
  }
  return 'day';
}

/** Sprite edge lengths in device pixels. A size is rounded UP to the next step. */
export const SPRITE_LADDER: readonly number[] = Object.freeze([16, 24, 32, 40, 48, 56, 64, 80, 96, 128, 192, 256]);
export const SPRITE_CACHE_LIMIT = 200;

/** Round a device-pixel size up to the ladder (capped at 256). */
export function ladderSize(devicePx: number): number {
  for (let i = 0; i < SPRITE_LADDER.length; i++) {
    if (devicePx <= SPRITE_LADDER[i]!) return SPRITE_LADDER[i]!;
  }
  return 256;
}

/** The scale of a context's current transform (device pixels per unit), 1 when it cannot be read. */
export function contextScale(ctx: Ctx2D): number {
  try {
    const m = ctx.getTransform();
    const s = Math.hypot(m.a, m.b);
    return s > 0 && Number.isFinite(s) ? s : 1;
  } catch {
    return 1;
  }
}

/** Ladder size for something drawn `size` units wide into `ctx` (pixel ratio capped at 2, at most 256). */
export function spriteSizeFor(ctx: Ctx2D, size: number): number {
  const d = Math.min(size * contextScale(ctx), size * 2, 256);
  return ladderSize(Math.max(1, d));
}

/** min(devicePixelRatio, 2); 1 outside a browser. */
export function cappedPixelRatio(): number {
  const dpr = typeof window !== 'undefined' && typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1;
  return Math.min(2, Math.max(1, dpr || 1));
}

function createCanvas(w: number, h: number): SpriteCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  throw new Error('arcade-board-kit: drawing needs a browser canvas');
}

interface Entry {
  canvas: SpriteCanvas;
  group: string | null;
}

// Map iteration order is insertion order, so re-inserting on every hit makes the first key the least
// recently used one.
const cache = new Map<string, Entry>();
let painted = 0;

function release(entry: Entry): void {
  // Zeroing the size frees the backing store promptly (matters on iOS).
  entry.canvas.width = 0;
  entry.canvas.height = 0;
}

/**
 * The cached sprite for `key`, painting it with `paint` on a miss. `group` + `groupLimit` keep a family of
 * large sprites (the board frame) to a few entries.
 */
export function getSprite(
  key: string,
  w: number,
  h: number,
  paint: (ctx: Ctx2D, w: number, h: number) => void,
  group: string | null = null,
  groupLimit = Infinity,
): SpriteCanvas {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit.canvas;
  }
  const canvas = createCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const ctx = canvas.getContext('2d') as Ctx2D | null;
  if (!ctx) throw new Error('arcade-board-kit: could not get a 2D context for a sprite');
  paint(ctx, canvas.width, canvas.height);
  painted++;
  const entry: Entry = { canvas, group };
  cache.set(key, entry);

  if (group !== null && Number.isFinite(groupLimit)) {
    let members = 0;
    for (const e of cache.values()) if (e.group === group) members++;
    for (const [k, e] of cache) {
      if (members <= groupLimit) break;
      if (e.group === group && e !== entry) {
        cache.delete(k);
        release(e);
        members--;
      }
    }
  }
  while (cache.size > SPRITE_CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    const e = cache.get(oldest.value)!;
    cache.delete(oldest.value);
    release(e);
  }
  return canvas;
}

/** Drop every cached sprite (tests; the cache already keys on theme and pixel ratio). */
export function clearSpriteCache(): void {
  for (const entry of cache.values()) release(entry);
  cache.clear();
}

/** How many sprites are cached right now (never more than 200). */
export function spriteCacheSize(): number {
  return cache.size;
}

/** How many sprites were ever painted. Stands still once a scene is warm, even when the cache is full. */
export function spritesPainted(): number {
  return painted;
}

// ---------- small path helpers used by several draw modules ----------

/** Trace a rounded rectangle (does not fill or stroke). */
export function roundRectPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}
