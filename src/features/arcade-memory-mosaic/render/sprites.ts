// Pictures → textures → piece sprites (spec 4.14). Every canvas made here is given back by release(): that is what
// frees canvas memory on iOS. Pixels are never read back, so a cross-origin photo cannot break anything.
import { blobs } from '@/core/sdk';
import { atlasLayout, SPRITE_BUDGET, SPRITE_MARGIN, spritePlan } from '../logic/budget';
import { piecePath } from '../logic/cut';
import type { Cut } from '../logic/cut';
import type { Crop, PictureSource } from '../types';

const SLICE = 8;
const LEVELS = 3;

export class PictureError extends Error {}
export class MemoryError extends Error {}

export interface Sprites {
  /** Pixels per table unit. */
  q: number;
  sw: number;
  sh: number;
  texture: HTMLCanvasElement;
  /** The piece atlases at full size, then at a half and a quarter while that is still of use. */
  levels: HTMLCanvasElement[][];
  cells: Array<{ atlas: number; x: number; y: number }>;
  paths: Path2D[];
  release(): void;
}

function free(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function surface(w: number, h: number, kept: HTMLCanvasElement[]): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  kept.push(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new MemoryError('no canvas context');
  return ctx;
}

const frame = (): Promise<void> => new Promise((resolve) => {
  // A hidden tab gets no animation frames: the timer keeps the cut moving.
  let settled = false;
  const go = (): void => {
    if (!settled) {
      settled = true;
      resolve();
    }
  };
  requestAnimationFrame(go);
  setTimeout(go, 60);
});

export async function loadPhoto(blobId: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = blobs.url(blobId);
  try {
    await img.decode();
  } catch {
    throw new PictureError('the picture did not load');
  }
  if (!img.naturalWidth) throw new PictureError('the picture is empty');
  return img;
}

type Painter = (ctx: CanvasRenderingContext2D, crop: Crop, w: number, h: number) => void;

/** Something that can draw a crop of the picture at any size. */
export async function loadPicture(source: PictureSource): Promise<Painter> {
  if (source.kind === 'scene') {
    const { SCENES, drawScene } = await import('../scenes');
    if (!SCENES[source.sceneId]) throw new PictureError('unknown scene');
    return (ctx, crop, w, h) => drawScene(ctx, source.sceneId, crop, w, h);
  }
  const img = await loadPhoto(source.blobId);
  return (ctx, crop, w, h) => {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  };
}

interface BuildInput {
  source: PictureSource;
  crop: Crop;
  cut: Cut;
  onProgress?: (done: number) => void;
  signal: AbortSignal;
}

async function build(input: BuildInput, paint: Painter, budget: number): Promise<Sprites> {
  const { cut, crop, signal, onProgress } = input;
  const kept: HTMLCanvasElement[] = [];
  const release = (): void => kept.splice(0).forEach(free);
  try {
    // A drawn scene has no pixels of its own to run out of.
    const srcPerUnit = input.source.kind === 'scene' ? Infinity : crop.w / (cut.cols * cut.cw);
    const { q, sw, sh, texW, texH } = spritePlan(cut, srcPerUnit, budget);
    const tctx = surface(texW, texH, kept);
    paint(tctx, crop, texW, texH);
    const texture = tctx.canvas;
    const { atlases, cells } = atlasLayout(cut.n, sw, sh);
    const sheets = atlases.map((a) => surface(a.w, a.h, kept));
    const paths = Array.from({ length: cut.n }, (_, p) => piecePath(cut, p));
    for (let p = 0; p < cut.n; p++) {
      if (signal.aborted) throw new DOMException('left the board', 'AbortError');
      const cell = cells[p];
      const ctx = sheets[cell.atlas];
      const c = p % cut.cols;
      const r = (p - c) / cut.cols;
      const homeX = c * cut.cw - SPRITE_MARGIN;
      const homeY = r * cut.ch - SPRITE_MARGIN;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cell.x, cell.y, sw, sh);
      ctx.clip();
      ctx.translate(cell.x, cell.y);
      ctx.scale(q, q);
      ctx.translate(-homeX, -homeY);
      ctx.save();
      ctx.clip(paths[p]);
      ctx.drawImage(texture, 0, 0, cut.cols * cut.cw, cut.rows * cut.ch);
      // A soft bevel: light from the top left, inside the piece only.
      ctx.translate(1 / q, 1 / q);
      ctx.lineWidth = 2 / q;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.stroke(paths[p]);
      ctx.restore();
      ctx.lineWidth = 1.25 / q;
      ctx.strokeStyle = 'rgba(20, 24, 28, 0.35)';
      ctx.stroke(paths[p]);
      ctx.restore();
      if ((p + 1) % SLICE === 0) {
        onProgress?.(p + 1);
        await frame();
      }
    }
    const levels = [sheets.map((s) => s.canvas)];
    // Shrinking a sprite ten times in one go leaves jagged edges, so a zoomed-out board draws from smaller atlases.
    while (levels.length < LEVELS && q / 2 ** levels.length >= 0.9) {
      const smaller = levels[levels.length - 1].map((from) => {
        const ctx = surface(Math.ceil(from.width / 2), Math.ceil(from.height / 2), kept);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(from, 0, 0, from.width / 2, from.height / 2);
        return ctx.canvas;
      });
      levels.push(smaller);
    }
    onProgress?.(cut.n);
    return { q, sw, sh, texture, levels, cells, paths, release };
  } catch (err) {
    release();
    throw err;
  }
}

/** Cuts the picture. Rejects with PictureError (gone) or MemoryError (this phone cannot, even at half size). */
export async function buildSprites(input: BuildInput): Promise<Sprites> {
  const paint = await loadPicture(input.source);
  for (const budget of [SPRITE_BUDGET, SPRITE_BUDGET / 2]) {
    try {
      return await build(input, paint, budget);
    } catch (err) {
      if (input.signal.aborted) throw err;
    }
  }
  throw new MemoryError('this phone could not cut the picture');
}
