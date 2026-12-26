// Small drawings of this game. All of them are decoration: the words are always next to them.
import type { JSX } from 'react';
import { cx } from '@/core/ui';

interface GlyphProps { size?: number; className?: string }

const box = (size: number): { width: string; height: string } => ({ width: `${size / 16}rem`, height: `${size / 16}rem` });

/** One dorsal fin, cutting through a bit of water. */
export function FinGlyph({ size = 20, className }: GlyphProps): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" style={box(size)} className={cx('flex-none', className)} aria-hidden="true">
      <path d="M4.2 17.5C6.6 9.4 11.6 4.4 18.6 3.6c-2 3-2.6 8.2 1.1 13.9z" fill="currentColor" />
      <path d="M9.6 14.6c1.2-3 3-5.4 5.5-7" fill="none" stroke="var(--oh-surface)" strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
      <path d="M1.8 20.4c1.7-1.5 3.4-1.5 5.1 0s3.4 1.5 5.1 0 3.4-1.5 5.1 0 3.4 1.5 5.1 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

export function HookGlyph({ size = 24, className }: GlyphProps): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" style={box(size)} className={cx('flex-none', className)} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="14.5" cy="4" r="1.9" />
      <path d="M14.5 6v8.6a4.7 4.7 0 0 1-9.4 0v-2.2" />
      <path d="M5.1 12.4 8 14.6" />
    </svg>
  );
}

/** What is left of a fib: a cheerful fish skeleton. */
export function BonesGlyph({ size = 40, className }: GlyphProps): JSX.Element {
  return (
    <svg viewBox="0 0 56 28" style={{ width: `${size / 16}rem`, height: `${size / 32}rem` }} className={cx('flex-none', className)} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4.5C8.5 5 4 9 3 14c1 5 5.5 9 13 9.5 2-3 3-6 3-9.500s-1-6.5-3-9.500z" />
      <circle cx="10.5" cy="11.8" r="1.5" fill="currentColor" stroke="none" />
      <path d="M8 18c1.5.8 3 .8 4.5.2" />
      <path d="M19 14h24" />
      <path d="M25 8.5 27 14l-2 5.500M32 9.5 33.8 14 32 18.500M38.5 10.5 40 14l-1.5 3.5" />
      <path d="M43 14l9.5-7.500c-1.8 5-1.8 10 0 15z" />
    </svg>
  );
}

/** Barnacle's net, swept across a field when a fake is already in it. */
export function NetGlyph({ className }: { className?: string }): JSX.Element {
  return (
    <svg viewBox="0 0 90 60" className={cx('h-12 w-[4.5rem]', className)} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M88 4 62 18" strokeWidth="4" />
      <ellipse cx="40" cy="22" rx="24" ry="9" strokeWidth="3" />
      <path d="M16 22c0 18 10 32 24 32s24-14 24-32" />
      <path d="M22 28c10 6 26 6 36 0M20 37c12 7 28 7 40 0M27 46c8 4 18 4 26 0M28 29c0 9 3 18 9 24M40 31v23M52 29c0 9-3 18-9 24" strokeWidth="1.4" opacity="0.8" />
    </svg>
  );
}

/** Barnacle's calling card: a monocle. */
export function MonocleGlyph({ size = 20, className }: GlyphProps): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" style={box(size)} className={cx('flex-none', className)} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="10" cy="9.5" r="6.5" />
      <path d="M7 7.600c.8-1.3 2-2 3.5-2" opacity="0.6" />
      <path d="M15.5 13.200c3.5 2 1 5 3.2 6.8 1 .8 2 .5 2.6-.3" />
    </svg>
  );
}

/** A small scallop, full or waiting to be filled. */
export function ShellGlyph({ full, size = 28, className }: GlyphProps & { full: boolean }): JSX.Element {
  return (
    <svg viewBox="0 0 28 26" style={box(size)} className={cx('flex-none', full ? 'text-shell' : 'text-line-strong', className)} aria-hidden="true">
      <path d="M14 2.500c7 0 11.5 5 11.5 10.6 0 3.9-2.7 6.8-7.5 8.400l1 2.500H9l1-2.500c-4.8-1.6-7.5-4.5-7.5-8.400C2.5 7.5 7 2.5 14 2.500z"
        fill={full ? 'var(--oh-shell-soft)' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeDasharray={full ? undefined : '3 3'} />
      {full ? <path d="M14 5v15M9 6.500l2.5 13.500M19 6.5 16.5 20M5.5 11l4 8M22.5 11l-4 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /> : null}
    </svg>
  );
}
