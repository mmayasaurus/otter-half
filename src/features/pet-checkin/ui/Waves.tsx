// Slow water along the bottom of a scene. Decoration only; it lies still under reduced motion.
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';

const PERIOD = 120; // one swell, and exactly how far .fu-drift slides
const crest = (base: number, amp: number, width: number): string => {
  let d = `M0 ${base}`;
  for (let x = 0; x < width; x += PERIOD) d += `q${PERIOD / 4} ${-amp} ${PERIOD / 2} 0t${PERIOD / 2} 0`;
  return d;
};
const LAYERS = [
  { base: 16, amp: 12, opacity: 0.12, seconds: 13, shift: 0 },
  { base: 27, amp: 10, opacity: 0.16, seconds: 9, shift: -50 },
  { base: 40, amp: 8, opacity: 0.2, seconds: 17, shift: -90 },
];
const WIDTH = 960;

/** Fills its positioned parent (which clips it). `text` gives the water its colour, e.g. a state's own. */
export function Waves({ height = 56, className = 'text-cove' }: { height?: number; className?: string }): ReactNode {
  const reduced = useReducedMotion();
  return (
    <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${WIDTH} 56`} preserveAspectRatio="none" width={WIDTH} height={height} className={cx('pointer-events-none absolute bottom-0 left-0 max-w-none', className)}>
      {LAYERS.map((l) => (
        <g key={l.base} transform={`translate(${l.shift} 0)`}>
          <path className={reduced ? undefined : 'fu-drift'} style={{ animationDuration: `${l.seconds}s` }} fill="currentColor" fillOpacity={l.opacity} d={`${crest(l.base, l.amp, WIDTH + PERIOD * 2)}V60H0Z`} />
        </g>
      ))}
    </svg>
  );
}
