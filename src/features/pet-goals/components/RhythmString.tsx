// The last fourteen days of one goal, as beads on a string. Open days are part of the string, never a gap in it.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import type { CareItem } from '@/kits/pet-cove-kit';
import { beadView, beadsAltText } from '../logic/beads';
import type { BeadLike, BeadShape } from '../logic/beads';
import type { LocalDay } from '../logic/dates';
import './forage.css';

const STEP = 23;
const PAD = 16;
const sag = (i: number, n: number): number => 20 + 11 * Math.sin((Math.PI * (i + 0.5)) / n);

function Bead({ shape, x, y }: { shape: BeadShape; x: number; y: number }): ReactNode {
  switch (shape) {
    case 'shell':
      return (
        <g>
          <path d={`M${x - 3} ${y + 9}h6l1.5-3.2c3-1.4 5-3.9 5-6.8 0-4.6-4-7.5-9.5-7.5s-9.5 2.9-9.5 7.5c0 2.9 2 5.4 5 6.8z`} fill="var(--oh-tone)" stroke="var(--oh-surface)" strokeWidth="1.5" strokeLinejoin="round" />
          <path d={`M${x} ${y + 6.5}v-11M${x - 2} ${y + 6}l-3.2-8.5M${x + 2} ${y + 6}l3.2-8.5`} stroke="var(--oh-tone-ink)" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    case 'tiny':
      return (
        <g>
          <circle cx={x} cy={y} r="5.5" fill="var(--oh-tone)" stroke="var(--oh-surface)" strokeWidth="1.5" />
          <circle cx={x} cy={y} r="1.6" fill="var(--oh-tone-ink)" />
        </g>
      );
    case 'blanket':
      return (
        <g>
          <rect x={x - 8} y={y - 5.5} width="16" height="11" rx="4" fill="var(--oh-surface-2)" stroke="var(--oh-ink-3)" strokeWidth="1.4" />
          <path d={`M${x - 5} ${y}q2.5-3 5 0t5 0`} fill="none" stroke="var(--oh-ink-3)" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'ring':
      return <circle cx={x} cy={y} r="5" fill="var(--oh-surface)" stroke="var(--oh-ink-3)" strokeWidth="1.6" />;
    case 'none':
      return null;
    default:
      return <circle cx={x} cy={y} r="2" fill="var(--oh-ink-3)" />;
  }
}

/** Two leaves on the string where the goal was planted. */
function Sprout({ x, y }: { x: number; y: number }): ReactNode {
  return (
    <g className="pg-bead">
      <path d={`M${x} ${y}v-5`} stroke="var(--oh-good)" strokeWidth="1.6" strokeLinecap="round" />
      <path d={`M${x} ${y - 5}c-6 0-7.5-3-7.5-6 5 0 7.5 2 7.5 6zM${x} ${y - 5}c0-4 2.5-6 7.5-6 0 3-1.5 6-7.5 6z`} fill="var(--oh-good)" />
    </g>
  );
}

export interface RhythmStringProps { beads: readonly BeadLike[]; item: Pick<CareItem, 'schedule'>; /** the day it was planted */ createdDay?: LocalDay }

export function RhythmString({ beads, item, createdDay }: RhythmStringProps): ReactNode {
  const reduced = useReducedMotion();
  const n = beads.length;
  const threaded = beads.filter((b) => b.state === 'done' || b.state === 'tiny').length;
  useEffect(() => {
    if (reduced) return;
    for (let i = 0; i < Math.min(threaded, 8); i++) sfx.play('tick', { volume: 0.12, delay: 0.05 + i * 0.05, pitch: 1 + i * 0.04 });
    // Once per visit: a bead added while looking has its own drop.
  }, []);
  if (n === 0) return null;
  const at = beads.map((_, i) => [PAD + i * STEP, sag(i, n)] as const);
  const planted = beads.findIndex((b) => b.day === createdDay);
  const width = PAD * 2 + (n - 1) * STEP;
  return (
    <svg viewBox={`0 0 ${width} 58`} className="block h-auto w-full" role="img" aria-label={beadsAltText(beads, createdDay)} data-still={reduced || undefined}>
      <polyline points={[[0, 16], ...at, [width, 16]].map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--oh-ink-3)" strokeWidth="1.6" strokeLinejoin="round" />
      {beads.map((b, i) => {
        const { shape } = beadView(b, item, createdDay);
        const last = i === n - 1;
        return (
          // The state is in the key, so today's bead drops in when the goal is ticked here.
          <g key={`${b.day}|${b.state}`} className="pg-bead" data-new={(last && (shape === 'shell' || shape === 'tiny')) || undefined} style={{ animationDelay: `${i * 30}ms` }}>
            <Bead shape={shape} x={at[i][0]} y={at[i][1]} />
          </g>
        );
      })}
      {planted > 0 && <Sprout x={at[planted][0]} y={at[planted][1] - 9} />}
      <path d={`M${at[n - 1][0]} 38v5`} stroke="var(--oh-ink-2)" strokeWidth="1.6" strokeLinecap="round" />
      <text x={width - 1} y="54" textAnchor="end" fontSize="10.5" fontWeight="700" fill="var(--oh-ink-2)">today</text>
    </svg>
  );
}
