// Kelp-bulb lanterns on a string: three for Lantern Hour, five for Raft Up. A lit one also grows a flame, so the
// difference never rests on colour.
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '@/core/ui';
import type { LanternStage } from '../logic/lantern';
import './rituals.css';

export interface LanternGarlandProps {
  count: 3 | 5;
  lit: readonly boolean[];
  /** How far the lit ones have burned down. */
  level?: LanternStage;
  sway?: boolean;
  /** 0..1.. size of the glow; default 1. */
  glow?: number;
  /** Lights change one after another, this far apart. */
  stagger?: number;
  className?: string;
}
const W = 360;
const string = (x: number): number => 14 + 30 * (1 - ((x - W / 2) / (W / 2)) ** 2);
const STRING = Array.from({ length: 19 }, (_, i) => `${i ? 'L' : 'M'}${i * 20} ${string(i * 20).toFixed(1)}`).join('');

export function LanternBulb({ lit, level = 'lit' }: { lit: boolean; level?: LanternStage }): ReactNode {
  return (
    <>
      <path className="rt-bulb__leaf" d="M0 -3q-10 -8 -15 1q8 7 15 -1Zq10 -8 15 1q-8 7 -15 -1Z" />
      <path className="rt-bulb__body" d="M0 -1C11 -1 15.5 9 13.5 19C11.5 28 6 33 0 33S-11.5 28 -13.5 19C-15.5 9 -11 -1 0 -1Z" />
      <path className="rt-bulb__rib" d="M-5.5 3C-9 13 -8 24 -3.5 30M5.5 3C9 13 8 24 3.5 30" />
      {lit && (level === 'ember'
        ? <circle className="rt-bulb__ember" cy="23" r="3.6" />
        : <path className="rt-bulb__flame" data-low={level === 'low' || undefined} d="M0 5C5 12 7 16 7 20A7 7 0 0 1 -7 20C-7 16 -4 13 0 5Z" />)}
    </>
  );
}

export function LanternGarland({ count, lit, level = 'lit', sway = false, glow = 1, stagger = 0, className }: LanternGarlandProps): ReactNode {
  return (
    <svg className={cx('rt rt-garland', className)} viewBox={`0 0 ${W} 100`} data-level={level} data-sway={sway || undefined} aria-hidden="true" focusable="false">
      <g className="rt-garland__line">
        <path d={STRING} fill="none" stroke="var(--rt-kelp)" strokeWidth="4" strokeLinecap="round" />
        {Array.from({ length: count }, (_, i) => {
          const x = ((i + 1) * W) / (count + 1);
          const on = lit[i] === true;
          return (
            <g key={i} transform={`translate(${x} ${(string(x) + 4).toFixed(1)})`}>
              <g className="rt-bulb" data-lit={on || undefined} style={{ '--rt-wait': `${i * stagger}ms`, '--rt-sway': `${(i % 3) * -0.9}s` } as CSSProperties}>
                <g transform={`translate(0 18) scale(${glow.toFixed(3)})`}><circle className="rt-bulb__glow" r="34" /><circle className="rt-bulb__glow" r="21" /></g>
                <LanternBulb lit={on} level={level} />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
