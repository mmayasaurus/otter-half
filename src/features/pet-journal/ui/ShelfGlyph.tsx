// Seven 24 px line drawings, one per shelf, and the small marks for the other kinds of page.
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import type { PageKind, ShelfId } from '../types';

const PATHS: Record<ShelfId, ReactNode> = {
  // sunrise over a line
  morning: <><path d="M3 17.5h18" /><path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" /><path d="M12 6.5v3M5.4 9.6l1.9 1.9M18.6 9.6l-1.9 1.9M6 21h12" /></>,
  // lantern
  night: <><path d="M9 6.5c0-4 6-4 6 0" /><path d="M7.5 6.5h9l1 3h-11zM7.5 9.5v8h9v-8M6.5 17.5h11l-1 3h-9z" /><path d="M12 11.3c1.7 1.9 1.7 3.9 0 4.6-1.7-.7-1.7-2.7 0-4.6z" /></>,
  // two level waves
  settle: <><path d="M3 10c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0" /><path d="M3 15.5c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0" /></>,
  // sparkle on a wave
  lift: <><path d="M12 3.5c.5 3.3 1.7 4.5 5 5-3.3.5-4.5 1.7-5 5-.5-3.3-1.7-4.5-5-5 3.3-.5 4.5-1.7 5-5z" /><path d="M3 18.5c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0" /></>,
  // a stone seen through water
  inward: <><path d="M3 7c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0" /><path d="M6.2 17.8c-1-3 2-5.6 5.3-5.8 3.7-.2 6.8 2.4 6.3 5.3-.3 1.9-2.6 2.7-5.9 2.7-3.2 0-5.2-.6-5.7-2.2z" /><path d="M9.3 15.3c.7-.8 1.5-1.1 2.4-1.2" /></>,
  // a horizon with a far sail
  big: <><path d="M3 15.5h18" /><path d="M13 5v8.5h5.2zM11.2 7.8v5.7H8zM7.5 15.5l1 2h8.2l1.3-2" /><path d="M4 20.5h5M13 20.5h7" /></>,
  // two reeds leaning together
  us: <><path d="M6 21c.3-5 1.7-8.6 4.4-11.8M18 21c-.3-5-1.7-8.6-4.4-11.8" /><path d="M10 9.7l1.7-4.5M14 9.7l-1.7-4.5" strokeWidth={3.4} /><path d="M7 16.5c-1.7-.4-2.9-1.5-3.5-3.3M17 16.5c1.7-.4 2.9-1.5 3.5-3.3" /></>,
};
export function ShelfGlyph({ shelf, size = 24 }: { shelf: ShelfId; size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[shelf]}
    </svg>
  );
}

const TINT: Record<ShelfId, string> = {
  morning: 'bg-shell-soft text-shell', night: 'bg-pearl-soft text-pearl', settle: 'bg-cove-soft text-cove', lift: 'bg-warn-soft text-warn',
  inward: 'bg-primary-soft text-primary', big: 'bg-good-soft text-good', us: 'bg-accent-soft text-accent',
};
export function ShelfMark({ shelf, size = 44 }: { shelf: ShelfId; size?: number }): ReactNode {
  return <span className={cx('grid shrink-0 place-items-center rounded-control', TINT[shelf])} style={{ width: size, height: size }}><ShelfGlyph shelf={shelf} size={size * 0.6} /></span>;
}

const KIND: Record<Exclude<PageKind, 'prompt'>, ReactNode> = {
  free: <><path d="M12 21V9" /><path d="M12 9c-3-1-4.2-3.2-3.5-6 2.5.8 3.7 2.7 3.5 6zM12 12c3-.8 4.5-2.7 4.3-5.5-2.7.4-4.2 2.2-4.3 5.5zM12 15.5c-2.7-.4-4.2-1.9-4.5-4.3 2.5.1 4 1.5 4.5 4.3z" /></>,
  one: <><path d="M12 21v-8" /><circle cx={12} cy={8.5} r={2} /><path d="M12 6.5c-1.8-3 1.8-3 0 0M14 8.5c3-1.8 3 1.8 0 0M10 8.5c-3 1.8-3-1.8 0 0M12 10.5c1.8 3-1.8 3 0 0" /></>,
  rinse: <path d="M12 21c0-6 1-10 6-13-5 0-9 2-8 7" />,
};
/** The mark of a page: its shelf when it answers a question, else what kind it is. */
export function PageMark({ kind, shelf, size = 44 }: { kind: PageKind; shelf?: ShelfId; size?: number }): ReactNode {
  if (shelf) return <ShelfMark shelf={shelf} size={size} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-control bg-good-soft text-good" style={{ width: size, height: size }}>
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {KIND[kind === 'prompt' ? 'free' : kind]}
      </svg>
    </span>
  );
}
