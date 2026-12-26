// The little badges on counted dice: a tick for a match, a star for a wild one. Never colour alone.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';

export type Mark = 'match' | 'wild' | undefined;

export function Badge({ mark, size }: { mark: Mark; size: number }): ReactElement | null {
  if (!mark) return null;
  const px = Math.max(16, Math.round(size * 0.36));
  return (
    <span
      className={cx('ld-count absolute -top-1.5 -right-1.5 z-10 grid place-items-center rounded-pill ring-2 ring-surface', mark === 'wild' ? 'bg-shell text-shell-ink' : 'bg-primary text-primary-ink')}
      style={{ width: px, height: px }} data-mark={mark}
    >
      <svg viewBox="0 0 20 20" width={px * 0.72} height={px * 0.72} aria-hidden="true">
        {mark === 'wild'
          ? <path d="M10 1.500l2.500 5.600 6.100.6-4.600 4.100 1.300 6L10 14.700l-5.300 3.100 1.300-6L1.400 7.700l6.100-.6z" fill="currentColor" />
          : <path d="M4 10.500l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3.400" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    </span>
  );
}

/** Lies over a dice tray of fixed size, slot on slot (the tray keeps 10 px between dice). */
export function TrayMarks({ marks, size }: { marks: Mark[]; size: number }): ReactElement {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center gap-[10px]" aria-hidden="true">
      {marks.map((mark, i) => (
        <span key={i} className="relative shrink-0" style={{ width: size, height: size }}><Badge mark={mark} size={size} /></span>
      ))}
    </div>
  );
}
