// Still pictures for long lists and canvases. In-memory caches only; nothing is persisted.
import { hash32 } from '@/kits/rpg-engine';
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { mix } from './color';
import { normalizeLook, stableStringify } from './look';
import { composeHero, composePortrait } from './rig/compose';
import { toSvgString } from './rig/tree';
import type { Pose, SvgNode } from './types';

/** Least-recently-used map. */
export class Lru<V> {
  private readonly map = new Map<string, V>();
  constructor(private readonly max: number) {}
  get size(): number { return this.map.size; }
  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v !== undefined) { this.map.delete(key); this.map.set(key, v); }
    return v;
  }
  set(key: string, v: V): void {
    this.map.delete(key);
    this.map.set(key, v);
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value!);
  }
  delete(key: string): void { this.map.delete(key); }
}

export const artKey = (look: HeroLook, gearArt: readonly Id[]): string =>
  String(hash32(`${stableStringify(normalizeLook(look))}|${gearArt.join(',')}`));

/** A class means nothing outside the app's stylesheet. */
const bare = ({ attrs: { class: _c, ...attrs }, children, ...node }: SvgNode): SvgNode =>
  ({ ...node, attrs, ...(children ? { children: children.map(bare) } : {}) });

/** A bitmap cannot overflow like the figure on the page does, so its window leaves room for a hare's ears. */
export const FIGURE_BOX = '-2 -4 68 68';

/** One figure as a standalone SVG document. No animation, fixed ids. */
export function heroSvgString(look: HeroLook, gearArt: readonly Id[], o: { pose?: Pose; crop?: 'figure' | 'portrait'; px?: number } = {}): string {
  const root: SvgNode = o.crop === 'portrait'
    ? composePortrait({ look, gearArt, uid: 'b', disc: mix(normalizeLook(look).palette.accent, '#8FB9B4', 0.45) })
    : composeHero({ look, gearArt: [...gearArt], pose: o.pose ?? 'idle', uid: 'b', animate: false, shadow: true });
  const side = o.px ?? 96;
  const viewBox = o.crop === 'portrait' ? root.attrs.viewBox! : FIGURE_BOX;
  return toSvgString(bare({ ...root, attrs: { xmlns: 'http://www.w3.org/2000/svg', width: side, height: side, ...root.attrs, viewBox } }));
}

const urls = /* @__PURE__ */ new Lru<string>(64);
export function heroThumbUrl(look: HeroLook, gearArt: readonly Id[]): string {
  const key = artKey(look, gearArt);
  let url = urls.get(key);
  if (!url) urls.set(key, (url = `data:image/svg+xml;utf8,${encodeURIComponent(heroSvgString(look, gearArt, { crop: 'portrait' }))}`));
  return url;
}

// Dropped, never closed: a caller may still be drawing the oldest one, and a closed bitmap throws in its canvas.
const bitmaps = /* @__PURE__ */ new Lru<Promise<ImageBitmap>>(48);

async function rasterise(svg: string, side: number): Promise<ImageBitmap> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    // Through an <img> and a canvas: createImageBitmap straight from an SVG blob is unreliable on Safari.
    const img = new Image();
    img.src = url;
    await img.decode();
    let canvas: HTMLCanvasElement | OffscreenCanvas;
    if (typeof OffscreenCanvas === 'undefined') {
      canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [side, side];
    } else canvas = new OffscreenCanvas(side, side);
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!ctx) throw new Error('rpg-art: no 2d canvas for heroBitmap');
    ctx.drawImage(img, 0, 0, side, side);
    return await createImageBitmap(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A figure as a bitmap for canvases, `px` CSS pixels at the screen's density. Shared through a cache of 48, so do not
 * close() it; it stays valid for as long as you keep it. Rejects when the browser cannot decode it.
 */
export function heroBitmap(look: HeroLook, gearArt: Id[], px: number): Promise<ImageBitmap> {
  const css = Number.isFinite(px) && px > 0 ? px : 96;
  const side = Math.ceil(css * Math.min(globalThis.devicePixelRatio || 1, 3));
  const key = `${artKey(look, gearArt)}|${side}`;
  const known = bitmaps.get(key);
  if (known) return known;
  const made = rasterise(heroSvgString(look, gearArt, { px: side }), side);
  bitmaps.set(key, made);
  made.catch(() => bitmaps.delete(key));
  return made;
}
