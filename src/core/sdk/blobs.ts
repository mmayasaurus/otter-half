// Images: compressed on the phone, stored once under an unguessable id, referenced from documents by id.
import { randomToken } from './ids';
import { LIMITS, isValidBlobId } from './protocol';
import { API_BASE, request } from './runtime';
import { ApiError, type BlobInfo, type UploadOpts } from './types';

const DEFAULT_EDGE = 1600;
const DEFAULT_QUALITY = 0.82;
const MIN_QUALITY = 0.5;
const MIN_EDGE = 64;

/** Scales (width, height) down so the longest edge is at most `maxEdge`. Never scales up. */
export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release(): void;
}

async function decode(file: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // some browsers cannot decode every format this way: let an <img> try
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('no intrinsic size');
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ApiError('invalid', 'This file is not an image this phone can read');
  }
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function hasAlpha(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let i = 3; i < data.length; i += 4) if (data[i]! < 250) return true;
  return false;
}

/** Draws the image at the given size and encodes it as WebP, or JPEG/PNG where WebP cannot be written. */
async function render(img: Decoded, width: number, height: number, quality: number, mayHaveAlpha: boolean): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ApiError('invalid', 'This phone could not process the image');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.source, 0, 0, width, height);

  // browsers that cannot write WebP answer with a PNG
  const webp = await encode(canvas, 'image/webp', quality);
  if (webp?.type === 'image/webp') return webp;
  if (mayHaveAlpha && hasAlpha(ctx, width, height)) {
    const png = webp?.type === 'image/png' ? webp : await encode(canvas, 'image/png');
    if (png && png.size <= LIMITS.blobBytes) return png;
  }
  ctx.globalCompositeOperation = 'destination-over'; // JPEG has no transparency: put white behind it
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  const jpeg = await encode(canvas, 'image/jpeg', quality);
  if (!jpeg) throw new ApiError('invalid', 'This phone could not process the image');
  return jpeg;
}

async function prepare(file: Blob, opts: UploadOpts): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await decode(file);
  try {
    // re-encoding would freeze an animation: small GIFs go up as they are
    if (file.type === 'image/gif' && file.size <= LIMITS.blobBytes) return { blob: file, width: img.width, height: img.height };
    const mayHaveAlpha = file.type !== 'image/jpeg';
    let edge = Math.max(MIN_EDGE, Math.round(opts.maxEdge ?? DEFAULT_EDGE));
    let quality = Math.min(1, Math.max(MIN_QUALITY, opts.quality ?? DEFAULT_QUALITY));
    for (;;) {
      const { width, height } = fitWithin(img.width, img.height, edge);
      // always re-encoded, even when small enough already: this drops camera metadata such as the location
      const blob = await render(img, width, height, quality, mayHaveAlpha);
      if (blob.size <= LIMITS.blobBytes) return { blob, width, height };
      if (quality > MIN_QUALITY) quality = Math.max(MIN_QUALITY, quality - 0.12);
      else if (edge > MIN_EDGE) edge = Math.max(MIN_EDGE, Math.round(Math.min(edge, Math.max(img.width, img.height)) * 0.8));
      else throw new ApiError('too_large', 'This image is too large');
    }
  } finally {
    img.release();
  }
}

export const blobs = {
  /**
   * Compresses an image on this phone (longest edge ≤ maxEdge, ≤ 1.5 MB, camera metadata removed) and stores
   * it. Needs the server: rejects with OfflineError offline, ApiError when the file is not a usable image.
   */
  async upload(file: Blob, opts: UploadOpts = {}): Promise<BlobInfo> {
    const { blob, width, height } = await prepare(file, opts);
    const id = randomToken(32);
    await request('PUT', `/api/blobs/${id}`, { raw: blob });
    return { id, url: blobs.url(id), width, height };
  },
  /** The address of a stored image, for <img src>. Cached by the browser for good: a blob never changes. */
  url(id: string): string {
    return `${API_BASE}/api/blobs/${encodeURIComponent(id)}`;
  },
  /** Deletes a stored image. Removing one that no longer exists is fine. */
  async remove(id: string): Promise<void> {
    if (!isValidBlobId(id)) throw new ApiError('invalid', 'Bad blob id');
    await request('DELETE', `/api/blobs/${id}`);
  },
};
