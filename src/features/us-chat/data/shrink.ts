// Photos are made small on the phone before anything is stored or sent (spec 4.8).
import { PHOTO_EDGE, THUMB_EDGE } from '../model';
import { fitWithin } from '../logic/photoLayout';

export interface Shrunk { full: Blob; thumb: Blob; w: number; h: number }

interface Source { image: CanvasImageSource; w: number; h: number; free(): void }

async function decode(file: Blob): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { image: bitmap, w: bitmap.width, h: bitmap.height, free: () => bitmap.close() };
    } catch {
      // Some phones only decode certain formats through an <img>: try that next.
    }
  }
  const url = URL.createObjectURL(file);
  const free = (): void => URL.revokeObjectURL(url);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error('This image has no size');
    return { image: img, w: img.naturalWidth, h: img.naturalHeight, free };
  } catch (error) {
    free();
    throw error;
  }
}

function draw(src: Source, edge: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const { w, h } = fitWithin(src.w, src.h, edge);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('This phone could not draw the image'));
  ctx.fillStyle = '#ffffff'; // JPEG has no transparency
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src.image, 0, 0, w, h);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve({ blob, w, h }) : reject(new Error('This phone could not save the image'))), 'image/jpeg', quality);
  });
}

export async function shrinkPhoto(file: Blob): Promise<Shrunk> {
  const src = await decode(file);
  try {
    const full = await draw(src, PHOTO_EDGE, 0.85);
    const thumb = await draw(src, THUMB_EDGE, 0.7);
    return { full: full.blob, thumb: thumb.blob, w: full.w, h: full.h };
  } finally {
    src.free();
  }
}
