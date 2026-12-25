// Warmth as a curl of steam over a warm stone bowl. Not a bar, and nothing turns red.
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { WARMTH, fill } from '../content/copy';
import { COVE } from '../constants';
import { warmthWords } from '../logic/peek';
import type { WarmthMeterProps } from '../types';
import { useWarmth } from '../warmth';
import './cove.css';

const CURLS = [
  { d: 'M24 27C17 22 30 18 24 12 20 8 24 4 27 3', from: 0 },
  { d: 'M15 27C10 23 19 19 14 14 12 12 13 9 15 8', from: 1 / 3 },
  { d: 'M33 27C28 23 38 19 33 14 31 12 32 9 34 8', from: 2 / 3 },
];

export function WarmthArt({ part, size = 48 }: { part: number; size?: number }): ReactNode {
  return (
    <svg className="ck-fig" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <g className="ck-steam" fill="none" strokeLinecap="round" strokeWidth={3.2}>
        {CURLS.map((c) => {
          const filled = Math.min(1, Math.max(0, (part - c.from) * 3));
          return (
            <g key={c.d}>
              <path d={c.d} stroke="var(--oh-line-strong)" opacity={0.28} />
              {filled > 0 && <path d={c.d} pathLength={1} strokeDasharray={`${filled} 2`} stroke="var(--oh-accent)" />}
            </g>
          );
        })}
      </g>
      <path d="M7 31h34c0 8-6.5 13-17 13S7 39 7 31Z" fill="var(--oh-shell-soft)" stroke="var(--oh-shell)" strokeWidth={2} strokeLinejoin="round" />
      <path d="M13 36.5c2 2.5 5 3.6 8.5 3.9" stroke="var(--oh-shell)" strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.55} />
    </svg>
  );
}

export function WarmthMeterView({ now, gentle = false, compact = false }: { now: number; gentle?: boolean; compact?: boolean }): ReactNode {
  const words = warmthWords(now);
  return (
    <div role="img" aria-label={`${fill(WARMTH.aria, { level: words })}, ${now}${gentle ? `. ${WARMTH.gentle}` : ''}`} className={cx('inline-flex items-center', compact ? 'gap-1.5' : 'gap-3')}>
      <WarmthArt part={now / COVE.warmthBank} size={compact ? 34 : 56} />
      <span aria-hidden="true" className="flex min-w-0 flex-col leading-tight">
        <span className={cx('nums font-display font-semibold text-ink', compact ? 'text-lg' : 'text-2xl')}>{now}</span>
        <span className="text-xs text-ink-2">{compact ? WARMTH.label : `${WARMTH.label}, ${words}`}</span>
        {gentle && !compact && <span className="mt-0.5 text-xs font-bold text-pearl">{WARMTH.gentle}</span>}
      </span>
    </div>
  );
}

export function WarmthMeter({ memberId, compact }: WarmthMeterProps): ReactNode {
  const w = useWarmth(memberId);
  return <WarmthMeterView now={w.now} gentle={w.gentleDay} compact={compact} />;
}
