// The last four weeks on a cord: a bulb where a lantern lit, a blade where it grew, a knot where I rested, and bare
// cord for everything else. No names, no colours per person, and no mark for a day without.
import type { ReactNode } from 'react';
import type { HistoryBead } from '../logic/growth';

const PER_ROW = 14;
const STEP = 22;

export function beadWords(beads: readonly HistoryBead[]): string {
  const grew = beads.filter((b) => b.state === 'lantern' || b.state === 'grew').length;
  const lit = beads.filter((b) => b.state === 'lantern').length;
  return `Grew on ${grew} of the last ${beads.length} days.${lit ? ` ${lit === 1 ? '1 lantern' : `${lit} lanterns`}.` : ''}`;
}

export function BeadString({ beads }: { beads: readonly HistoryBead[] }): ReactNode {
  const w = PER_ROW * STEP;
  const rows = Math.ceil(beads.length / PER_ROW);
  const sag = (x: number): number => 8 + 5 * Math.sin((Math.PI * x) / w);
  return (
    <svg role="img" aria-label={beadWords(beads)} className="hg-lamp h-auto w-full max-w-md" viewBox={`0 0 ${w} ${rows * 34}`}>
      {Array.from({ length: rows }, (_, r) => (
        <g key={r} transform={`translate(0 ${r * 34})`}>
          <path d={`M0 8Q${w / 2} 18 ${w} 8`} fill="none" stroke="var(--oh-line-strong)" strokeWidth={1.8} strokeLinecap="round" />
          {beads.slice(r * PER_ROW, (r + 1) * PER_ROW).map((b, i) => {
            const x = (i + 0.5) * STEP;
            if (b.state === 'cord') return null;
            return (
              <g key={b.day} transform={`translate(${x} ${sag(x).toFixed(1)})`} data-bead={b.state}>
                {b.state === 'lantern' && <><path d="M0 0C3.600 1.600 7 5.400 7 9.800A7 7 0 0 1-7 9.800C-7 5.400-3.600 1.600 0 0Z" fill="var(--oh-select)" stroke="var(--oh-shell)" strokeWidth={1.5} strokeLinejoin="round" /><ellipse cx={-2.2} cy={8} rx={1.400} ry={2.400} fill="var(--hg-gleam)" /></>}
                {b.state === 'grew' && <path d="M0 0C6 3 7 10 1 16C-5 11-5 4 0 0ZM.4 2C.8 6 1 10 1 14" fill="var(--oh-primary-soft)" stroke="var(--oh-primary)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />}
                {b.state === 'rest' && <path d="M-6.500-3Q0-5.500 6.500-3V4Q0 6.500-6.500 4ZM-6.500.5Q0 3 6.500.5" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth={1.5} strokeLinejoin="round" />}
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
