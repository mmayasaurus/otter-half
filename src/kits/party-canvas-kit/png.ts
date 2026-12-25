// Canvas Kit — PNG export.
import { clampInt } from './geometry';
import { renderDrawing, scratchCanvas } from './render';
import type { Drawing } from './types';

/** PNG of the whole page, `px` wide (clamped 64..2048), height round(px / aspect). Paper defaults to 'light'. */
export async function drawingToPng(
  d: Drawing, px: number, opts?: { paper?: 'light' | 'dark' | 'transparent' },
): Promise<Blob> {
  const width = clampInt(px, 64, 2048);
  const height = Math.round(width / d.aspect);
  const { canvas, ctx } = scratchCanvas(width, height);
  renderDrawing(ctx, d, { x: 0, y: 0, width }, { paper: opts?.paper ?? 'light' });
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/png' });
  if (!('toBlob' in canvas)) {
    // An OffscreenCanvas without convertToBlob: copy it onto a detached element.
    const el = document.createElement('canvas');
    el.width = width;
    el.height = height;
    el.getContext('2d')?.drawImage(canvas as unknown as CanvasImageSource, 0, 0);
    return toBlob(el);
  }
  return toBlob(canvas);
}

function toBlob(el: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    el.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be encoded'))), 'image/png');
  });
}
