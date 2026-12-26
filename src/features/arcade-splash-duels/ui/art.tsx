// The small drawings of the splash pool. All original, all flat shapes, all readable at thumb size and in both themes.
import type { CSSProperties, ReactNode } from 'react';
import { SEA_TOKENS } from '@/kits/arcade-board-kit';
import { cx } from '@/core/ui';

interface ArtProps { className?: string; style?: CSSProperties }

/** The leaping sprat. Faces up and to the right. */
export function Sprat({ className, style }: ArtProps) {
  return (
    <svg viewBox="0 0 120 80" className={className} style={style} aria-hidden="true">
      <path d="M22 40 4 20c-1-2 1-4 3-3l25 12Z M22 40 4 60c-1 2 1 4 3 3l25-12Z" fill="#c9791b" />
      <path d="M18 40C36 14 74 8 104 32c5 4 8 8 8 10s-3 5-8 8C74 70 36 66 18 40Z" fill="#f2a534" stroke="#7a4508" strokeWidth="3" />
      <path d="M30 46c20 14 46 13 76 0-28 24-60 22-76 0Z" fill="#fff0cf" />
      <path d="M60 14c8-10 18-11 24-9-3 5-3 9-3 13Z" fill="#c9791b" stroke="#7a4508" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M78 24c-6 9-6 22 0 32" fill="none" stroke="#7a4508" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="94" cy="34" r="6" fill="#fffdf6" /><circle cx="95.500" cy="34" r="3.200" fill="#2b2118" />
    </svg>
  );
}

/** The kelp leaf that is not a fish: tall, green and pointed, a different outline altogether. */
export function Leaf({ className, style }: ArtProps) {
  return (
    <svg viewBox="0 0 60 100" className={className} style={style} aria-hidden="true">
      <path d="M30 98C4 72 4 30 32 3c24 27 24 67-2 95Z" fill="#5f8d2b" stroke="#2f4c12" strokeWidth="3" />
      <path d="M31 14C27 42 27 66 30 92M30 40l-12-8M29 54l-14-7M30 48l13-9M29.500 64l12-9" fill="none" stroke="#2f4c12" strokeWidth="2.500" strokeLinecap="round" />
    </svg>
  );
}

/** A fan shell: ridged, with a flat foot. */
export function FanShell({ className, style }: ArtProps) {
  const { fill, shade } = SEA_TOKENS.pearl;
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <path d="M38 82 10 46C8 24 28 8 50 8s42 16 40 38L62 82Z" fill={fill} stroke="#6d5f4c" strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 78V14M44 78 26 22M56 78 74 22M40 80 14 40M60 80 86 40" stroke={shade} strokeWidth="4" strokeLinecap="round" />
      <path d="M34 82h32l4 10H30Z" fill="#e7c9a0" stroke="#6d5f4c" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

/** A round pebble with a stripe. */
export function Stone({ className, style }: ArtProps) {
  const { fill, shade } = SEA_TOKENS.slate;
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <ellipse cx="50" cy="54" rx="38" ry="31" fill={fill} stroke="#8b929b" strokeWidth="4" />
      <path d="M18 44c18 12 44 14 66 4" fill="none" stroke="#b9bfc6" strokeWidth="5" strokeLinecap="round" />
      <path d="M24 70c14 10 36 11 50 2" fill="none" stroke={shade} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** One crest of the Heave Ho swell. */
export function Crest({ className, style }: ArtProps) {
  return (
    <svg viewBox="0 0 240 56" preserveAspectRatio="none" className={className} style={style} aria-hidden="true">
      <path d="M0 46C34 46 46 12 82 10c30-2 40 16 22 22 26 2 34-22 62-22 34 0 40 36 74 36v8H0Z" fill="currentColor" />
      <path d="M8 44c30-4 42-28 74-30M128 28c14-12 26-14 38-12 28 2 34 26 62 28" fill="none" stroke="var(--oh-surface)" strokeWidth="3.500" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}

/** Water behind a playfield: a soft basin with two rings of ripples. */
export function Pool({ children, className, ...rest }: { children?: ReactNode; className?: string } & Omit<React.HTMLAttributes<HTMLDivElement>, 'children' | 'className'>) {
  return (
    <div {...rest} className={cx('relative overflow-hidden rounded-card border-2 border-cove/30 bg-cove-soft', className)}>
      <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full text-cove opacity-20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M20 60q14-10 28 0t28 0M300 40q14-10 28 0t28 0M40 340q14-10 28 0t28 0M290 350q14-10 28 0t28 0M330 200q12-9 24 0t24 0M10 200q12-9 24 0t24 0" />
        </g>
      </svg>
      {children}
    </div>
  );
}

/** A little fish that fills as something gets done. */
export function TinyFish({ on, className }: { on: boolean | undefined; className?: string }) {
  return (
    <svg viewBox="0 0 40 24" className={cx('h-4 w-6', on ? 'text-good' : on === false ? 'text-warn' : 'text-line-strong', className)} aria-hidden="true">
      <path d="M10 12 2 5v14Zm0 0c5-10 20-12 28 0-8 12-23 10-28 0Z" fill={on === undefined ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      {on === false && <path d="m20 8 8 8m0-8-8 8" stroke="var(--oh-surface)" strokeWidth="2.500" strokeLinecap="round" />}
    </svg>
  );
}
