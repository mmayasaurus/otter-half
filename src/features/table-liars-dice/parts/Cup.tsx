// The woven cup, drawn once in two tones of the theme. It is never an exact copy of anything: just reeds and a rope rim.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';

export type CupPose = 'down' | 'rocking' | 'up' | 'tipped';
const ROWS = [18, 29, 40, 51];
/** Half the width of the cup at height y. */
const half = (y: number): number => 22 + (y - 8) * 0.24;

export function Cup({ size = 44, pose = 'down', tremble = false, className }: { size?: number; pose?: CupPose; tremble?: boolean; className?: string }): ReactElement {
  return (
    <span className={cx('inline-block shrink-0', tremble && 'ld-tremble', className)} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 80 72" width={size} height={size} className="ld-cup block overflow-visible" data-pose={pose}>
        <path d="M18 8h44l11 50a4 4 0 0 1-4 5H11a4 4 0 0 1-4-5z" className="fill-shell-soft stroke-shell" strokeWidth="2.5" strokeLinejoin="round" />
        {ROWS.map((y, row) => (
          <g key={y} className="stroke-shell" strokeWidth="2.6" strokeLinecap="round" opacity="0.62">
            {Array.from({ length: 6 }, (_, i) => {
              const w = half(y) * 2;
              const x = 40 - w / 2 + ((i + (row % 2 ? 0.55 : 0.1)) * w) / 6;
              return x + w / 9 < 40 + w / 2 - 1 ? <path key={i} d={`M${x} ${y}q${w / 18} ${row % 2 ? 3.4 : -3.4} ${w / 9} 0`} fill="none" /> : null;
            })}
          </g>
        ))}
        <path d="M16.5 8.5h47" className="stroke-shell" strokeWidth="6" strokeLinecap="round" />
        <path d="M7.5 61.5h65" className="stroke-shell" strokeWidth="7" strokeLinecap="round" />
        <path d="M10 61.5h60" className="stroke-shell-soft" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 6" />
      </svg>
    </span>
  );
}

/** For the rare round in which nobody had even one. */
export function Feather(): ReactElement {
  return (
    <svg viewBox="0 0 60 30" width="60" height="30" className="ld-feather text-ink-3" aria-hidden="true">
      <path d="M4 24C16 6 38 1 56 6 50 20 30 28 12 23z" fill="currentColor" opacity="0.35" />
      <path d="M2 27C18 18 34 11 56 6M20 19l2-9M30 14.500l4-9M27 16l8 5M38 11.500l7 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
