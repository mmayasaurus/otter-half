// Pictures: shrinking what was picked, finding the right address, and the mosaic (spec 4.5).
import { useEffect, useState, type ReactElement } from 'react';
import { ImageOff } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { cx } from '@/core/ui';
import { SyncWave, type BlobId, type Keepsake } from '@/kits/us-common-kit';
import { PhotoCorner } from './art';
import { COPY } from './copy';
import { mosaic } from './logic';
import { PHOTO_EDGE, PHOTO_QUALITY, THUMB_EDGE, THUMB_QUALITY, type KeepsakeMeta } from './model';
import { slotOfEntry, type OutboxFile, type OutboxItem, type StagedPhoto } from './outbox';

// ------------------------------------------------------------------------------------------------- preparing

interface Decoded { source: CanvasImageSource; width: number; height: number; close(): void }

async function decode(file: Blob): Promise<Decoded> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    // Some browsers read more formats through an <img> than through createImageBitmap.
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  }
}

async function draw(img: Decoded, edge: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, edge / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('no canvas');
  // JPEG has no transparency: a screenshot with clear corners gets white ones.
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, w, h);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(img.source, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('the picture could not be written');
  return { blob, w, h };
}

/** Two sizes of one picked file. Rejects when this phone cannot read it. */
export async function prepPhoto(file: Blob, slot: string): Promise<StagedPhoto> {
  const img = await decode(file);
  try {
    if (!img.width || !img.height) throw new Error('an empty picture');
    const full = await draw(img, PHOTO_EDGE, PHOTO_QUALITY);
    const thumb = await draw(img, THUMB_EDGE, THUMB_QUALITY);
    return { slot, full: full.blob, thumb: thumb.blob, w: full.w, h: full.h };
  } finally {
    img.close();
  }
}

// ------------------------------------------------------------------------------------------------ addresses

/** One picture, wherever it is at the moment. */
export interface Shot { id: string; thumb: string; full: string; waiting: boolean }

const localUrls = new Map<string, { full: string; thumb: string }>();
/** Object URLs for a photo that is still on this phone; one pair per photo until it has gone up. */
export function localUrlsOf(photo: Pick<StagedPhoto, 'slot' | 'full' | 'thumb'>): { full: string; thumb: string } {
  let urls = localUrls.get(photo.slot);
  if (!urls) localUrls.set(photo.slot, (urls = { full: URL.createObjectURL(photo.full), thumb: URL.createObjectURL(photo.thumb) }));
  return urls;
}
export function releaseUrls(slot: string): void {
  const urls = localUrls.get(slot);
  if (!urls) return;
  localUrls.delete(slot);
  // A moment's grace: the tile may still be swapping to the uploaded picture.
  setTimeout(() => {
    URL.revokeObjectURL(urls.full);
    URL.revokeObjectURL(urls.thumb);
  }, 10_000);
}

/** The thumb when this module made one, otherwise the picture itself. */
export function photoSrc(id: BlobId, meta: KeepsakeMeta | undefined, size: 'thumb' | 'full'): string {
  return blobs.url((size === 'thumb' && meta?.photos?.[id]?.t) || id);
}

const localShot = (file: OutboxFile): Shot => ({ id: `local:${file.slot}`, ...localUrlsOf(file), waiting: true });
export const remoteShot = (id: BlobId, meta: KeepsakeMeta | undefined): Shot =>
  ({ id, thumb: photoSrc(id, meta, 'thumb'), full: photoSrc(id, meta, 'full'), waiting: false });

/** While something of a keepsake is still in the outbox, the outbox knows the order (4.5). */
export function shotsOf(photos: Keepsake['photos'], meta: KeepsakeMeta | undefined, item: OutboxItem | undefined): Shot[] {
  if (!item) return (photos ?? []).map((id) => remoteShot(id, meta));
  return item.order.flatMap((entry) => {
    const slot = slotOfEntry(entry);
    if (slot === null) return [remoteShot(entry, meta)];
    const file = item.files.find((f) => f.slot === slot);
    return file ? [localShot(file)] : [];
  });
}

// ------------------------------------------------------------------------------------------------- pictures

/** An image that fades in, says so when it cannot be had, and tries again on a tap. */
export function Picture({ src, alt, className }: { src: string; alt: string; className?: string }): ReactElement {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setState('loading'), [src]);
  if (state === 'failed') {
    return (
      <button
        type="button"
        className="pointer-events-auto relative z-10 flex size-full flex-col items-center justify-center gap-1 bg-surface-2 p-2 text-center text-xs font-semibold text-ink-2"
        aria-label={`${COPY.photoGone}. Try again`}
        onClick={() => { setAttempt((n) => n + 1); setState('loading'); }}
      >
        <ImageOff className="size-5" aria-hidden="true" />
        Photo isn't available right now
      </button>
    );
  }
  return (
    <img
      key={attempt}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      onLoad={() => setState('ready')}
      onError={() => setState('failed')}
      className={cx('size-full object-cover transition-opacity duration-150', state === 'loading' ? 'opacity-0' : 'opacity-100', className)}
    />
  );
}

export function Mosaic({ shots, max, title, onOpen, className }: {
  shots: readonly Shot[];
  max: number;
  title: string;
  /** Given: every tile is a button. Without it the mosaic is part of whatever holds it. */
  onOpen?(index: number): void;
  className?: string;
}): ReactElement | null {
  const { tiles, more } = mosaic(shots.length, max);
  if (tiles.length === 0) return null;
  return (
    <div
      className={cx('relative grid grid-cols-6 grid-rows-4 gap-0.5 overflow-hidden rounded-card bg-surface-2', tiles.length === 1 ? 'aspect-[4/3]' : 'aspect-[3/2]', className)}
      data-mosaic={shots.length}
    >
      {tiles.map((tile, i) => {
        const shot = shots[i];
        if (!shot) return null;
        const name = `Photo ${i + 1} of ${shots.length} from ${title}`;
        const inner = (
          <>
            <Picture src={max > 4 && tiles.length === 1 ? shot.full : shot.thumb} alt={onOpen ? '' : name} />
            {shot.waiting ? <span className="absolute bottom-1.5 left-1.5 rounded-pill bg-surface/90 px-2 py-1 text-ink shadow-card"><SyncWave pending /></span> : null}
            {more > 0 && i === tiles.length - 1 ? (
              <span className="absolute inset-0 grid place-items-center bg-ink/70 font-display text-2xl font-semibold text-bg" aria-label={`and ${more} more`}>+{more}</span>
            ) : null}
          </>
        );
        const place = { gridColumn: `${tile.x + 1} / span ${tile.w}`, gridRow: `${tile.y + 1} / span ${tile.h}` };
        return onOpen ? (
          <button key={shot.id} type="button" style={place} className="relative min-h-0 min-w-0 overflow-hidden active:brightness-95" aria-label={name} onClick={() => onOpen(i)}>{inner}</button>
        ) : (
          <span key={shot.id} style={place} className="relative block min-h-0 min-w-0 overflow-hidden">{inner}</span>
        );
      })}
      <PhotoCorner className="pointer-events-none absolute left-0 top-0" />
    </div>
  );
}
