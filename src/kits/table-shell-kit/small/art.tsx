// Small original drawings of the shell.
import type { ReactElement } from 'react';

/** Two fronds of kelp, tied at the bottom: worn around the winner's avatar. */
export function KelpLaurel({ size }: { size: number }): ReactElement {
  const frond = 'M50 94C24 92 8 74 8 48 8 34 13 22 22 14';
  const leaves = [[13, 66, -58], [8, 50, -84], [10, 34, -108], [22, 80, -36], [18, 19, -130]] as const;
  const half = (
    <>
      <path d={frond} fill="none" className="stroke-good" strokeWidth="3" strokeLinecap="round" />
      {leaves.map(([x, y, r]) => (
        <path key={y} d="M0 0C5-7 14-7 18 0 14 5 5 6 0 0Z" transform={`translate(${x} ${y}) rotate(${r})`} className="fill-good" />
      ))}
    </>
  );
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="pointer-events-none absolute">
      {half}
      <g transform="translate(100 0) scale(-1 1)">{half}</g>
      <circle cx="50" cy="94" r="4" className="fill-shell" />
    </svg>
  );
}

export function SmallShell({ on }: { on: boolean }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        d="M12 21 9 20C3.500 17.400 1.500 10 4.700 6.200 6.300 3.300 9.500 2.600 12 2.600s5.700.7 7.300 3.600C22.500 10 20.500 17.400 15 20Z"
        className={on ? 'fill-shell stroke-shell-ink' : 'fill-surface-2 stroke-line-strong'} strokeWidth="1.4"
      />
    </svg>
  );
}

/** An empty board on driftwood, for a lobby nobody has played in. */
export function EmptyTable(): ReactElement {
  return (
    <svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true">
      <path d="M10 66c20-7 80-7 100 0l-6 9c-22 5-66 5-88 0Z" className="fill-surface-2 stroke-line-strong" strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 20h60l10 40H20Z" className="fill-surface stroke-line-strong" strokeWidth="2.500" strokeLinejoin="round" strokeDasharray="5 5" />
      <path d="M45 20 40 60M60 20v40M75 20l5 40M27 33h66M23.500 47h73" className="stroke-line" strokeWidth="1.500" fill="none" />
      <circle cx="51" cy="40" r="4.500" className="fill-primary" />
      <rect x="64.500" y="49" width="9" height="9" rx="3" className="fill-accent" />
    </svg>
  );
}
