// The faces of the four kinds of pin, and the wrapped doodle note. Drawn to a pixel width, so the board, the
// archive miniatures and the viewer share them.
import { useState, type CSSProperties, type ReactElement } from 'react';
import { ImageOff } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { cx } from '@/core/ui';
import { Sticker } from '@/kits/us-common-kit';
import { DoodleCard } from './DoodleCard';
import { noteColor } from './content/copy';
import { noteFontSize, photoAspect } from './layout';
import type { Item, ItemOf, NoteColor } from './types';

export function NoteFace({ text, color, width }: { text: string; color: NoteColor; width: number }): ReactElement {
  const c = noteColor(color);
  return (
    <span className={cx('usb-card usb-note grid place-items-center', c.bg, c.edge)} style={{ padding: width * 0.08 }}>
      <p
        className="relative max-h-full w-full overflow-hidden whitespace-pre-wrap text-center font-display font-medium text-ink"
        style={{ fontSize: width * noteFontSize(text.trim().length), lineHeight: 1.2, overflowWrap: 'anywhere' }}
      >
        {text}
      </p>
    </span>
  );
}

export function BoardPhoto({ item, className, style }: { item: ItemOf<'photo'>; className?: string; style?: CSSProperties }): ReactElement {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={cx('grid place-items-center bg-surface-2 text-ink-3', className)} style={style} role="img" aria-label="This photo has not reached this phone">
        <ImageOff aria-hidden="true" className="h-1/4 max-h-10 w-1/4" />
      </span>
    );
  }
  return (
    <img
      src={blobs.url(item.blob)} width={item.pw} height={item.ph} loading="lazy" decoding="async" draggable={false} alt="" onError={() => setFailed(true)}
      className={cx('bg-surface-2 object-cover', className)} style={style}
    />
  );
}

function PhotoFace({ item, width }: { item: ItemOf<'photo'>; width: number }): ReactElement {
  return (
    <span className="usb-card usb-paper block bg-surface" style={{ padding: `${width * 0.05}px ${width * 0.05}px 0` }}>
      <BoardPhoto item={item} className="block rounded-[2px]" style={{ width: width * 0.9, height: (width * 0.9) / photoAspect(item.pw, item.ph) }} />
      <span className="flex items-center justify-center" style={{ height: width * 0.2 }}>
        <span className="line-clamp-2 text-center font-display italic text-ink" style={{ fontSize: width * (item.caption && item.caption.length > 26 ? 0.07 : 0.09), lineHeight: 1.1 }}>
          {item.caption}
        </span>
      </span>
    </span>
  );
}

function DoodleFace({ item, width, near }: { item: ItemOf<'doodle'>; width: number; near: boolean }): ReactElement {
  return (
    <span className="usb-card usb-paper block bg-surface">
      <DoodleCard id={item.id} width={width} near={near} />
      {item.caption && (
        <span className="flex items-center justify-center px-1" style={{ height: width * 0.14 }}>
          <span className="truncate font-display italic text-ink" style={{ fontSize: width * 0.075, lineHeight: 1.1 }}>{item.caption}</span>
        </span>
      )}
    </span>
  );
}

export function ItemFace({ item, width, near }: { item: Item; width: number; near: boolean }): ReactElement {
  if (item.kind === 'note') return <NoteFace text={item.text} color={item.color} width={width} />;
  if (item.kind === 'photo') return <PhotoFace item={item} width={width} />;
  if (item.kind === 'doodle') return <DoodleFace item={item} width={width} near={near} />;
  return (
    <span className="block" style={{ filter: 'drop-shadow(0 3px 3px rgb(var(--oh-shadow-rgb) / 0.35))' }}>
      <Sticker id={item.sticker} size={width} />
    </span>
  );
}

/** Two loops, two tails and a knot, in kelp. */
export function Bow({ size, className }: { size: number; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 60 44" width={size} height={size * 0.73} aria-hidden="true" className={className}>
      <path d="M27 22 L12 42 L22 39 L30 25 L38 39 L48 42 L33 22 Z" fill="var(--oh-primary)" opacity="0.8" />
      <path d="M29 20 C18 2 3 5 6 17 C8 27 20 27 29 21 Z M31 20 C42 2 57 5 54 17 C52 27 40 27 31 21 Z" fill="var(--oh-primary)" stroke="var(--oh-surface)" strokeWidth="1.2" />
      <path d="M25 19 C19 11 12 10 11 15 M35 19 C41 11 48 10 49 15" fill="none" stroke="var(--oh-surface)" strokeWidth="1.4" opacity="0.5" strokeLinecap="round" />
      <rect x="24.5" y="14.5" width="11" height="12" rx="4.5" fill="var(--oh-primary)" stroke="var(--oh-surface)" strokeWidth="1.2" />
    </svg>
  );
}

export function WrappedFace({ width, from, untying = false }: { width: number; from: string; untying?: boolean }): ReactElement {
  return (
    <span className={cx('usb-card block bg-accent-soft bg-speckle', untying && 'usb-untie')}>
      <span className="usb-ribbon usb-ribbon-v inset-y-0 left-1/2 -translate-x-1/2" style={{ width: width * 0.12 }} />
      <span className="usb-ribbon usb-ribbon-h inset-x-0 top-[40%] -translate-y-1/2" style={{ height: width * 0.12 }} />
      <span className="absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2">
        <Bow size={width * 0.52} className="usb-bow block" />
      </span>
      {/* On the strip's small parcel the tag has no room to be read; the button's name says who it is from. */}
      {width >= 90 && <span
        className="absolute bottom-[9%] left-1/2 max-w-[84%] -translate-x-1/2 -rotate-2 truncate rounded-[4px] bg-surface font-display italic text-ink shadow-card"
        style={{ fontSize: Math.max(11, width * 0.1), padding: `${width * 0.02}px ${width * 0.06}px` }}
      >
        from {from}
      </span>}
    </span>
  );
}
