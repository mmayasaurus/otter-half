// The Tide's face: three stacked wave curls in a circle. Never an otter.
import type { ReactElement } from 'react';
import type { BotLevel } from '@/kits/table-core-kit';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import '../shell.css';

const CURL = 'M9 0c3-4.6 8-4.7 10.4-1.6 1.6 2.2.3 4.8-1.9 4.6-1.5-.1-2.1-1.6-1.2-2.5M19.4-1.6C21.6.9 25.6 1 28 -1.4 30.6-4 35.3-3.4 37 0';
const DOTS: Record<BotLevel, number> = { ripple: 1, swell: 2, surge: 3 };

export function TideMark({ size = 40, thinking = false, level }: { size?: number; thinking?: boolean; level?: BotLevel }): ReactElement {
  const still = useReducedMotion();
  const dots = level ? DOTS[level] : 0;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center text-primary" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 46 46" width={size} height={size} fill="none">
        <circle cx="23" cy="23" r="21.5" className="fill-primary-soft stroke-primary" strokeWidth="2" />
        <g stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className={cx(thinking && !still && 'ts-roll')}>
          {[13.5, 22.5, 31.5].map((y, i) => (
            <g key={y}>
              <path d={CURL} transform={`translate(${i === 1 ? 2 : 0} ${dots ? y - 2 : y})`} opacity={1 - i * 0.24} />
            </g>
          ))}
        </g>
        {Array.from({ length: dots }, (_, i) => (
          <circle key={i} cx={23 + (i - (dots - 1) / 2) * 6} cy="38.6" r="2" fill="currentColor" />
        ))}
      </svg>
      {thinking && still && <span className="absolute -right-1 -bottom-1 rounded-pill bg-surface px-1 text-xs leading-none font-bold">…</span>}
    </span>
  );
}
