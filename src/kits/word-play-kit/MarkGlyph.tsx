import type { CSSProperties } from 'react';
import type { Mark, MemberId } from '@/kits/word-kit';
import { copy } from './copy';
import { resultLabel } from './marks';
import { OwnerBadge } from './OwnerBadge';

const STONE = 'M12.6 1.8C18.7 1.5 22.3 5.3 22.2 11.6 22.1 18.3 18.5 22.2 12.2 22.2 5.7 22.2 1.8 18.5 1.8 12.2 1.8 5.9 5.9 2.1 12.6 1.8Z';
const NOTCHED = 'M12.6 1.8C18.7 1.5 22.3 5.3 22.2 11.6 22.1 17.5 19.7 21.2 15.7 22 15.4 20 13.9 18.6 12 18.6S8.6 20 8.3 22C4.2 21.1 1.8 17.7 1.8 12.2 1.8 5.9 5.9 2.1 12.6 1.8Z';

export interface MarkGlyphProps {
  mark: Mark;
  /** default 16 */
  size?: 12 | 16 | 20 | 24;
  /** makes it an image with a name; without it the glyph is decorative */
  title?: string;
}

/** The three marks without a letter: notched solid, waved outline, dotted plain. */
export function MarkGlyph({ mark, size = 16, title }: MarkGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      style={{ flex: 'none' }}
    >
      {mark === 'anchored' && <path d={NOTCHED} fill="var(--oh-primary)" />}
      {mark === 'adrift' && (
        <>
          <path d={STONE} fill="var(--oh-accent-soft)" stroke="var(--oh-accent)" strokeWidth="2.4" />
          <path d="M5.5 13.5q2.2-4 4.3 0t4.4 0 4.3 0" fill="none" stroke="var(--oh-accent)" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {mark === 'gone' && (
        <>
          <path d={STONE} fill="var(--oh-surface-2)" />
          <circle cx="12" cy="12" r="3.2" fill="var(--oh-ink-3)" />
        </>
      )}
    </svg>
  );
}

const ORDER: readonly Mark[] = ['anchored', 'adrift', 'gone'];

export interface MarkLegendProps {
  /** full: glyph + name + meaning; compact: glyph + name */
  variant?: 'full' | 'compact';
}

export function MarkLegend({ variant = 'full' }: MarkLegendProps) {
  if (variant === 'compact') {
    return (
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-ink-2" aria-label={copy.marks.legend}>
        {ORDER.map((mark) => (
          <li key={mark} className="flex items-center gap-1.5">
            <MarkGlyph mark={mark} />
            {copy.marks.name[mark]}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="flex flex-col gap-2.5" aria-label={copy.marks.legend}>
      {ORDER.map((mark) => (
        <li key={mark} className="flex items-center gap-3">
          <MarkGlyph mark={mark} size={24} />
          <span>
            <strong className="font-bold text-ink">{copy.marks.name[mark]}:</strong>{' '}
            <span className="text-ink-2">{copy.marks.meaning[mark]}.</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface ResultGlyphsProps {
  rows: Mark[][];
  /** default 16 */
  size?: 12 | 16;
  /** rows beyond this collapse into "+N more" */
  maxRows?: number;
  owner?: MemberId;
  caption?: string;
}

/** A spoiler-free picture of a solve. */
export function ResultGlyphs({ rows, size = 16, maxRows, owner, caption }: ResultGlyphsProps) {
  const shown = maxRows === undefined ? rows : rows.slice(0, Math.max(0, maxRows));
  const hidden = rows.length - shown.length;
  return (
    <figure className="inline-flex flex-col items-center gap-2">
      <div role="img" aria-label={resultLabel(rows)} className="flex flex-col" style={{ gap: size / 4 }}>
        {shown.map((row, r) => (
          <div key={r} className="flex" style={{ gap: size / 4 } as CSSProperties}>
            {row.map((mark, i) => <MarkGlyph key={i} mark={mark} size={size} />)}
          </div>
        ))}
        {hidden > 0 && <span className="text-center text-xs font-bold text-ink-3">{copy.found.more(hidden)}</span>}
      </div>
      {(owner !== undefined || caption) && (
        <figcaption className="flex items-center gap-1.5 text-sm text-ink-2">
          {owner !== undefined && <OwnerBadge owner={owner} size="sm" />}
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
