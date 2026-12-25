// A cord with one place per day: a full shell, a small shell, a blanket knot, or just cord. No gaps are marked.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { COVE } from '../constants';
import { beadSummary } from '../logic/due';
import { useRhythm } from '../rhythm';
import type { Bead, RhythmStringProps } from '../types';
import './cove.css';

const SHELL = 'M-1.7 6h3.4l.4-1.3C4.7 3.7 6.3 1.7 6.3-.6 6.3-3.7 3.5-5.7 0-5.7S-6.3-3.7-6.3-.6c0 2.3 1.6 4.3 4.2 5.3Z';
const RIBS = 'M0 4.2V-3.6M-1 4.2-3.4-2.8M1 4.2 3.4-2.8';

export function RhythmStringView({ beads, label, size = 'md', showLabel = false }: { beads: readonly Bead[]; label: string; size?: 'sm' | 'md'; showLabel?: boolean }): ReactNode {
  const today = beads.at(-1);
  const was = useRef(today);
  const fresh = was.current?.day === today?.day && was.current?.state !== today?.state;
  useEffect(() => { was.current = today; }, [today]);
  const step = 18;
  const w = Math.max(1, beads.length) * step + 12;
  // The cord hangs a little in the middle.
  const y = (x: number): number => 8 + 7 * Math.sin((Math.PI * x) / w);
  const at = (i: number): number => 6 + step * (i + 0.5);
  const cord = Array.from({ length: 13 }, (_, i) => `${i ? 'L' : 'M'}${((w * i) / 12).toFixed(1)} ${y((w * i) / 12).toFixed(1)}`).join('');
  return (
    <div className="inline-block max-w-full align-middle">
      <svg role="img" aria-label={`${beadSummary(beads)}. ${label}.`} className="ck-fig h-auto max-w-full" width={w * (size === 'sm' ? 0.72 : 1)} viewBox={`0 0 ${w} 28`}>
        <path d={cord} fill="none" stroke="var(--oh-line-strong)" strokeWidth={2} strokeLinecap="round" />
        {beads.map((b, i) => {
          if (b.state === 'open') return null;
          const place = `translate(${at(i)} ${(y(at(i)) + (b.state === 'rest' ? 0 : 5)).toFixed(1)})`;
          return (
            <g key={b.day} transform={place}>
              <g className={fresh && i === beads.length - 1 ? 'ck-bead-new' : undefined}>
                {b.state === 'rest'
                  ? <path d="M-6-3.2Q0-5.8 6-3.2V3.4Q0 5.8-6 3.4ZM-6 .2Q0 2.4 6 .2" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth={1.5} strokeLinejoin="round" />
                  : (
                    <g transform={b.state === 'tiny' ? 'scale(.66)' : 'scale(1.15)'}>
                      <path d={SHELL} fill="var(--oh-shell-soft)" stroke="var(--oh-shell)" strokeWidth={1.5} strokeLinejoin="round" />
                      <path d={RIBS} fill="none" stroke="var(--oh-shell)" strokeWidth={1} strokeLinecap="round" />
                    </g>
                  )}
              </g>
            </g>
          );
        })}
      </svg>
      {showLabel && <p className="mt-0.5 text-xs text-ink-2" aria-hidden="true">{label.charAt(0).toUpperCase() + label.slice(1)}</p>}
    </div>
  );
}

export function RhythmString({ itemId, days = COVE.beadsDefault, size, showLabel }: RhythmStringProps): ReactNode {
  const { beads, label } = useRhythm(itemId, days);
  return <RhythmStringView beads={beads} label={label} size={size} showLabel={showLabel} />;
}
