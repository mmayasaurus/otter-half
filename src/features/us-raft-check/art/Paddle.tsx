// The shared paddle: driftwood, a leaf-shaped blade, and one small carved pattern for every check you finished.
import type { ReactElement } from 'react';
import { RING_EVERY, carve, notchPattern } from '../logic/state';

export const PADDLE_W = 320;
const FIRST_X = 76;
const STEP = 6.1;
/** Where the n-th drawn notch sits along the paddle, 0 to 1. For the ceremony's close-up. */
export const notchAt = (index: number): number => (FIRST_X + index * STEP + STEP / 2) / PADDLE_W;

/** Eight cuts, all drawn in a 5 by 14 box around (0, 0). `d` (1 to 5) is how deep the knife went. */
const CUTS: ((d: number) => string)[] = [
  (d) => `M-2.2 -7 L0 ${-5 + d * 1.6} L2.2 -7 Z`, // a V from the top edge
  (d) => `M-2.2 7 L0 ${5 - d * 1.6} L2.2 7 Z`, // and from below
  (d) => `M-0.7 ${-2 - d} H0.7 V${2 + d} H-0.7 Z`, // a straight stroke
  (d) => `M-2.2 ${1 + d * 0.8} L-0.9 ${1.6 + d * 0.8} L2.2 ${-1 - d * 0.8} L0.9 ${-1.6 - d * 0.8} Z`, // a slant
  (d) => `M0 ${-1.6 - d * 0.7} L1.9 0 L0 ${1.6 + d * 0.7} L-1.9 0 Z`, // a diamond
  (d) => `M-2.2 -7 H2.2 A2.2 ${1.5 + d * 0.7} 0 0 1 -2.2 -7 Z M-2.2 7 A2.2 ${1.5 + d * 0.7} 0 0 1 2.2 7 Z`, // two half-moons
  (d) => `M-1.9 ${-1 - d * 0.6} L0.6 0 L-1.9 ${1 + d * 0.6} L-0.6 ${1.6 + d * 0.6} L2 0 L-0.6 ${-1.6 - d * 0.6} Z`, // an arrow
  (d) => `M0 ${-2.6 - d * 0.5} a1.3 1.3 0 1 1 0.01 0 Z M0 ${2.6 + d * 0.5} a1.3 1.3 0 1 0 0.01 0 Z`, // two dots
];

export function Paddle({ notches, className, fresh = false, label }: {
  notches: readonly string[]; className?: string;
  /** Leave out the newest notch: the ceremony is about to carve it. */
  fresh?: boolean; label?: string;
}): ReactElement {
  const { rings, drawn } = carve(notches);
  return (
    <svg viewBox={`0 0 ${PADDLE_W} 44`} className={className} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <path d="M222 16 C238 4 272 1 300 8 C316 12 316 32 300 36 C272 43 238 40 222 28 Z" fill="var(--rc-wood)" stroke="var(--rc-wood-dark)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M230 22 H302 M246 13 C264 9 284 10 298 14 M250 32 C266 35 284 34 296 31" fill="none" stroke="var(--rc-wood-dark)" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
      <rect x="16" y="15" width="216" height="14" rx="7" fill="var(--rc-wood)" stroke="var(--rc-wood-dark)" strokeWidth="2" />
      <path d="M26 18.4 H222" stroke="var(--rc-wood-lit)" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      <rect x="4" y="9" width="20" height="26" rx="9" fill="var(--rc-wood)" stroke="var(--rc-wood-dark)" strokeWidth="2" />
      <path d="M10 14 V30" stroke="var(--rc-wood-lit)" strokeWidth="2.4" strokeLinecap="round" />
      {Array.from({ length: Math.min(rings, 6) }, (_, i) => (
        <rect key={i} x={30 + i * 7} y="13.6" width="4.4" height="16.8" rx="2" fill="var(--rc-brass)" stroke="var(--rc-wood-dark)" strokeWidth="0.9" />
      ))}
      {drawn.map((id, i) => (fresh && i === drawn.length - 1 ? null : <Notch key={id} id={id} x={FIRST_X + i * STEP + STEP / 2} />))}
    </svg>
  );
}

function Notch({ id, x }: { id: string; x: number }): ReactElement {
  const { shape, depth } = notchPattern(id);
  const d = CUTS[shape](depth);
  return (
    <g transform={`translate(${x} 22)`}>
      <path d={d} transform="translate(0.7 0.7)" fill="var(--rc-cut-lit)" opacity="0.9" />
      <path d={d} fill="var(--rc-cut)" />
    </g>
  );
}
/** The newest cut on its own, laid over a `fresh` paddle of the same size. */
export function FreshNotch({ notches, className }: { notches: readonly string[]; className?: string }): ReactElement | null {
  const { drawn } = carve(notches);
  const id = drawn[drawn.length - 1];
  if (!id) return null;
  return <svg viewBox={`0 0 ${PADDLE_W} 44`} className={className} aria-hidden="true"><Notch id={id} x={FIRST_X + (drawn.length - 1) * STEP + STEP / 2} /></svg>;
}

export function paddleLabel(count: number): string {
  return count === 1 ? 'One notch on the paddle' : `${count} notches on the paddle`;
}
