// What a keepsake looks like: its drawing, its picture, its words, its glyph, or at least its kind (spec 3.3).
import { useState } from 'react';
import { blobs } from '@/core/sdk';
import { cx } from '@/core/ui';
import { DrawingThumb } from '@/kits/party-canvas-kit';
import { kindOf } from '../model/shelf';
import type { KeepsakeLike } from '../model/types';
import { SHELF, TITLE_KIND } from '../strings';
import { dayWord } from './common';

export const kindRowOf = (k: KeepsakeLike) => (k.kind === 'title' ? TITLE_KIND : kindOf(k.kind));

function Glyph({ children, large }: { children: string; large: boolean }) {
  return <span aria-hidden="true" data-preview="glyph" className={cx('leading-none', large ? 'py-10 text-7xl' : 'text-5xl')}>{children}</span>;
}

function Picture({ k, large }: { k: KeepsakeLike; large: boolean }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <Glyph large={large}>{kindRowOf(k).glyph}</Glyph>;
  return (
    <img src={blobs.url(k.preview.blobId!)} loading="lazy" draggable={false} onError={() => setBroken(true)} data-preview="image"
      alt={large ? k.title : ''} className={large ? 'max-h-[60vh] w-full rounded-card object-contain' : 'size-full object-cover'} />
  );
}

/** `large` is the sheet; otherwise the picture part of a tile. */
export function KeepsakePreview({ keepsake: k, large = false }: { keepsake: KeepsakeLike; large?: boolean }) {
  const kind = kindRowOf(k);
  const { drawing, blobId, text, glyph } = k.preview;
  if (drawing) {
    return <span data-preview="drawing" className="flex"><DrawingThumb drawing={drawing} size={large ? 280 : 104} alt={large ? SHELF.previewAlt(kind.noun, k.title, dayWord(k.createdAt)) : undefined} /></span>;
  }
  if (blobId) return <Picture k={k} large={large} />;
  if (text) {
    return large
      ? <p data-preview="text" className="max-h-[60vh] w-full overflow-y-auto whitespace-pre-wrap rounded-card border border-line bg-shell-soft p-5 font-display text-xl leading-snug text-ink">{text}</p>
      : <span data-preview="text" className="flex size-full items-center bg-shell-soft px-3 pb-1.5 pt-9 font-display text-sm leading-snug text-ink"><span className="line-clamp-3">{text}</span></span>;
  }
  return <Glyph large={large}>{glyph || kind.glyph}</Glyph>;
}
