// The Bond ring: how far the two of you are into this level. It only ever fills.
import { type ReactElement } from 'react';
import { go } from '@/core/nav';
import { useBond, useDayTallies } from '../hooks';
import { t } from '../strings';
import './economy.css';

export interface RingArtProps {
  size: number;
  /** 0 … 1 */
  value: number;
  level?: number;
  /** Today's shared XP is all in: a small closed eye, no words. */
  resting?: boolean;
}

export function RingArt({ size, value, level, resting }: RingArtProps): ReactElement {
  const width = Math.max(4, Math.round(size / 10));
  const r = (size - width) / 2;
  const length = 2 * Math.PI * r;
  const c = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" aria-hidden="true">
      <circle cx={c} cy={c} r={r} stroke="var(--oh-surface-2)" strokeWidth={width} />
      <circle cx={c} cy={c} r={r} stroke="var(--oh-line)" strokeWidth="1" />
      {value > 0 && (
        <circle
          className="eco-ring__arc" cx={c} cy={c} r={r} stroke="var(--oh-accent)" strokeWidth={width} strokeLinecap="round"
          strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(1, value))} transform={`rotate(-90 ${c} ${c})`}
        />
      )}
      {resting && (
        <g transform={`translate(${c} ${size - width / 2})`}>
          <circle r={width * 0.95} fill="var(--oh-surface)" stroke="var(--oh-line)" />
          <path d={`M${-width * 0.45} ${-width * 0.1}q${width * 0.45} ${width * 0.55} ${width * 0.9} 0`} stroke="var(--oh-ink-2)" strokeWidth="1.500" strokeLinecap="round" />
        </g>
      )}
      {level !== undefined && (
        <text x={c} y={c} dy="0.36em" textAnchor="middle" fill="var(--oh-ink)" fontSize={size * (level > 99 ? 0.28 : 0.36)} fontWeight="700" fontFamily="var(--font-display)">
          {level}
        </text>
      )}
    </svg>
  );
}

export function BondRing({ size = 44, showLevel }: { size?: number; showLevel?: boolean }): ReactElement {
  const bond = useBond();
  const { xpFull } = useDayTallies();
  return (
    <button
      type="button"
      aria-hidden={bond.introduced ? undefined : true}
      tabIndex={bond.introduced ? undefined : -1}
      aria-label={bond.introduced ? t('aria.ring', { n: bond.level }) : undefined}
      onClick={() => go('/purse')}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill"
    >
      <RingArt size={size} value={bond.intoLevel / bond.forNext} level={showLevel && bond.introduced ? bond.level : undefined} resting={xpFull} />
    </button>
  );
}
