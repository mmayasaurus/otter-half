// One to four thumbnails in a fixed-shape grid. The box comes from the stored sizes, so a photo that loads
// late never moves the thread (spec 4.8).
import { useEffect, useState, type ReactElement } from 'react';
import { ImageOff } from 'lucide-react';
import { useConnection } from '@/core/sdk';
import { cx } from '@/core/ui';
import { photoLayout } from '../logic/photoLayout';
import { t } from '../content/copy';

export interface GridPhoto { url: string; w: number; h: number }
const W = 260;
/** A thumb that did not come is asked for again after these waits, and whenever the connection returns. */
const AGAIN_MS = [2_000, 6_000, 20_000];

export function Thumb({ url, alt }: { url: string; alt: string }): ReactElement {
  const [state, setState] = useState<'wait' | 'ok' | 'bad'>('wait');
  const [tries, setTries] = useState(0);
  const { online } = useConnection();
  useEffect(() => {
    if (state !== 'bad' || !online) return;
    const wait = AGAIN_MS[tries];
    if (wait === undefined) return;
    const timer = setTimeout(() => {
      setTries(tries + 1);
      setState('wait');
    }, wait);
    return () => clearTimeout(timer);
  }, [state, tries, online]);
  useEffect(() => {
    if (!online) setTries(0);
  }, [online]);
  if (state === 'bad') {
    return (
      <span className="grid size-full place-items-center gap-1 bg-surface-2 p-2 text-center text-xs text-ink-2" role="img" aria-label={t('photo.unavailable')}>
        <ImageOff className="size-6" aria-hidden="true" />
      </span>
    );
  }
  return (
    <img
      src={url} alt={alt} draggable={false} decoding="async"
      onLoad={() => setState('ok')} onError={() => setState('bad')}
      className={cx('size-full select-none object-cover transition-opacity duration-200', state === 'wait' && 'opacity-0')}
    />
  );
}

export function PhotoGrid({ photos, alt, onOpen }: { photos: GridPhoto[]; alt: string; onOpen?(n: number): void }): ReactElement {
  const box = photoLayout(photos.length, photos, W);
  return (
    <div className="relative overflow-hidden rounded-card bg-surface-2" style={{ width: 'min(260px, 72vw)', aspectRatio: `${box.width} / ${box.height}` }}>
      {box.cells.map((c, n) => {
        const style = {
          left: `${(c.x / box.width) * 100}%`, top: `${(c.y / box.height) * 100}%`,
          width: `${(c.w / box.width) * 100}%`, height: `${(c.h / box.height) * 100}%`,
        };
        const p = photos[n]!;
        const name = photos.length > 1 ? `${alt} (${n + 1} of ${photos.length})` : alt;
        return onOpen ? (
          <button key={n} type="button" className="absolute overflow-hidden bg-surface-2 transition-opacity active:opacity-80" style={style} onClick={() => onOpen(n)}>
            <Thumb url={p.url} alt={name} />
          </button>
        ) : (
          <div key={n} className="absolute overflow-hidden" style={style}><Thumb url={p.url} alt={name} /></div>
        );
      })}
    </div>
  );
}
