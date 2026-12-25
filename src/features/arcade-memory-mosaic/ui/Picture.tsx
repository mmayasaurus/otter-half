// One picture, wherever it is shown: thumbnails, the cut preview, the lid, the gallery. Photos are plain <img>s with
// the trim done in CSS; Cove scenes are drawn when they scroll into view. No pixel is ever read back.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { blobs } from '@/core/sdk';
import { cx } from '@/core/ui';
import type { Cut } from '../logic/cut';
import { sourceSize } from '../logic/grid';
import type { Crop, PictureSource, SceneId } from '../types';

/** A photo chosen on this phone that has not been uploaded yet. */
export interface LocalPhoto { kind: 'file'; url: string; w: number; h: number }
export type AnyPicture = PictureSource | LocalPhoto;

export const pictureSize = (p: AnyPicture): { w: number; h: number } => (p.kind === 'file' ? { w: p.w, h: p.h } : sourceSize(p));

function SceneCanvas({ id, crop, cover }: { id: SceneId; crop: Crop; cover: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { x, y, w, h } = crop;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    let gone = false;
    const paint = async (): Promise<void> => {
      const { drawScene } = await import('../scenes');
      const box = canvas.getBoundingClientRect();
      if (gone || !box.width) return;
      const width = Math.min(900, Math.round(box.width * Math.min(2, window.devicePixelRatio || 1)));
      canvas.width = width;
      canvas.height = Math.round((width * h) / w);
      const ctx = canvas.getContext('2d');
      if (ctx) drawScene(ctx, id, { x, y, w, h }, canvas.width, canvas.height);
    };
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      void paint();
    }, { rootMargin: '200px' });
    seen.observe(canvas);
    return () => {
      gone = true;
      seen.disconnect();
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [id, x, y, w, h]);
  return <canvas ref={ref} aria-hidden="true" className={cx('absolute inset-0 size-full', cover && 'object-cover')} />;
}

/** The cut as an SVG path in table units. */
export function cutPath(cut: Cut): string {
  return cut.edges.map((e) => {
    let d = `M${e[0]} ${e[1]}`;
    for (let i = 2; i < 26; i += 6) d += `C${[0, 1, 2, 3, 4, 5].map((k) => Math.round(e[i + k] * 10) / 10).join(' ')}`;
    return d;
  }).join('');
}

export function CutLines({ cut }: { cut: Cut }) {
  const d = useMemo(() => cutPath(cut), [cut]);
  return (
    <svg viewBox={`0 0 ${cut.cols * cut.cw} ${cut.rows * cut.ch}`} preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
      <path d={d} fill="none" stroke="rgba(20, 24, 28, 0.6)" strokeWidth={5} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 2.4 }} />
      <path d={d} fill="none" stroke="rgba(255, 255, 255, 0.85)" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 1 }} />
    </svg>
  );
}

export interface PictureProps {
  picture: AnyPicture;
  /** Default: all of it. */
  crop?: Crop;
  /** Fill the parent and crop to it, instead of taking the trim's own shape. */
  cover?: boolean;
  /** Empty for a picture that is described right beside it. */
  alt: string;
  cut?: Cut;
  className?: string;
  style?: CSSProperties;
}

export function Picture({ picture, crop, cover = false, alt, cut, className, style }: PictureProps) {
  const [lost, setLost] = useState(false);
  const { w, h } = pictureSize(picture);
  const box = crop ?? { x: 0, y: 0, w, h };
  const src = picture.kind === 'scene' ? undefined : picture.kind === 'file' ? picture.url : blobs.url(picture.blobId);
  useEffect(() => setLost(false), [src]);
  return (
    <div
      role={alt && picture.kind === 'scene' ? 'img' : undefined} aria-label={alt && picture.kind === 'scene' ? alt : undefined}
      className={cx('relative overflow-hidden bg-surface-2', cover && 'size-full', className)}
      style={cover ? style : { aspectRatio: `${box.w} / ${box.h}`, ...style }}
    >
      {picture.kind === 'scene' && <SceneCanvas id={picture.sceneId} crop={box} cover={cover} />}
      {src && !lost && (
        <img
          src={src} alt={alt} draggable={false} loading="lazy" decoding="async" onError={() => setLost(true)}
          className={cover ? 'absolute inset-0 size-full object-cover' : 'absolute max-w-none'}
          style={cover ? undefined : { width: `${(w / box.w) * 100}%`, height: `${(h / box.h) * 100}%`, left: `${(-box.x / box.w) * 100}%`, top: `${(-box.y / box.h) * 100}%` }}
        />
      )}
      {src && lost && (
        <span className="absolute inset-0 flex items-center justify-center bg-shell-soft p-2 text-center text-sm text-ink-2">
          {cover ? <span aria-hidden="true">🧩</span> : 'Picture no longer available'}
          {cover && <span className="sr-only">Picture no longer available</span>}
        </span>
      )}
      {cut && <CutLines cut={cut} />}
    </div>
  );
}
