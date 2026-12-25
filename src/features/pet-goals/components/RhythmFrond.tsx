// A rhythm as a frond of kelp: one to five blades. No number, no arrow, and nothing is said when it thins.
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { Blades } from '../logic/beads';
import './forage.css';

/** [path of the blade, mid-rib], tallest in the middle */
const BLADES = [
  'M32 60C25 46 27 28 33 8c6 17 6 38-1 52z',
  'M30 60C19 52 14 38 14 22c10 8 17 24 16 38z',
  'M34 60c1-15 7-28 17-35 1 15-5 29-17 35z',
  'M29 60C17 58 7 50 3 39c12 2 23 11 26 21z',
  'M35 60c4-10 13-17 26-18-4 11-14 18-26 18z',
] as const;

export function RhythmFrond({ blades, grow, size = 64 }: { blades: Blades; /** the last blade is new since the last visit */ grow?: boolean; size?: number }): ReactNode {
  const reduced = useReducedMotion();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-still={reduced || undefined}>
      <path d="M8 62c8-5 16-5 24-2 8-3 16-3 24 2z" fill="var(--oh-line-strong)" />
      <g className="pg-sway">
        {BLADES.slice(0, blades).map((d, i) => (
          <path key={d} d={d} className="pg-blade" data-new={(grow && i === blades - 1) || undefined} fill={i % 2 ? 'var(--oh-good)' : 'var(--oh-cove)'} stroke="var(--oh-surface)" strokeWidth="1.5" strokeLinejoin="round" />
        )).reverse()}
      </g>
    </svg>
  );
}
