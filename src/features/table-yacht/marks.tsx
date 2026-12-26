// The small drawings: a pattern on every drawer, the sleeping limpet, the bunting, and the two seat markers.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { PipFace } from '@/kits/table-dice-kit';
import type { Seat } from '@/kits/table-core-kit';
import { ANY, FIVE, FOUR, HOUSE, LONG, LOWER_FROM, SHORT, THREE } from './points';
import type { Box } from './points';

type Dot = readonly [x: number, y: number];
const DOTS: Record<number, readonly Dot[]> = {
  [THREE]: [[7, 3.4], [3.2, 10], [10.8, 10]],
  [FOUR]: [[3.8, 3.8], [10.2, 3.8], [3.8, 10.2], [10.2, 10.2]],
  // a ring of five, one point up
  [FIVE]: [0, 1, 2, 3, 4].map((i): Dot => [7 + 4.9 * Math.sin((i * 2 * Math.PI) / 5), 7.4 - 4.9 * Math.cos((i * 2 * Math.PI) / 5)]),
  [HOUSE]: [[2.6, 4.2], [7, 4.2], [11.4, 4.2], [4.8, 10], [9.2, 10]],
};

export function PatternMark({ box, size = 14, className }: { box: Box; size?: number; className?: string }): ReactElement {
  if (box < LOWER_FROM) return <span className={cx('shrink-0', className)}><PipFace value={box + 1} size={size} decorative /></span>;
  const bars = box === SHORT ? 4 : box === LONG ? 5 : 0;
  return (
    <svg viewBox="0 0 14 14" width={size} height={size} className={cx('block shrink-0', className)} aria-hidden="true">
      {(DOTS[box] ?? []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={box === HOUSE && i > 2 ? 1.9 : 1.75} fill="currentColor" />)}
      {Array.from({ length: bars }, (_, i) => {
        const step = 13 / bars;
        const height = 3 + (i * 9.5) / (bars - 1);
        return <rect key={i} x={0.6 + i * step} y={13 - height} width={step - 0.9} height={height} rx={0.8} fill="currentColor" />;
      })}
      {box === ANY && <path d="M1 8.2c1.5-3 3-3 4.2-.6s2.7 2.4 4-.2 2.5-2.4 3.8-.4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />}
    </svg>
  );
}

/** Lives in a drawer that was given up. It does not mind. */
export function Limpet({ yawn }: { yawn?: boolean }): ReactElement {
  return (
    <svg viewBox="0 0 24 18" width="22" height="16" aria-hidden="true" className={cx('block shrink-0 text-ink-2', yawn && 'ty-yawn')} data-limpet>
      <path d="M2.4 15.5C3.6 9.2 8 3.5 12 3.5s8.4 5.7 9.6 12Z" className="fill-shell-soft" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 4 7 9.5M12 4l5 5.5M12 4v4" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.450" />
      <path d="M7.4 11.6q1.3 1.3 2.6 0M14 11.6q1.3 1.3 2.6 0" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="12" cy="13.6" rx="0.9" ry="0.7" fill="currentColor" />
      <path d="M18.6 4.3h3l-3 3h3" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const FLAGS = ['fill-accent', 'fill-shell', 'fill-cove', 'fill-pearl'];
export function Bunting({ drop }: { drop?: boolean }): ReactElement {
  return (
    <svg viewBox="0 0 160 12" preserveAspectRatio="none" className={cx('pointer-events-none absolute inset-x-1 top-0 h-2.5', drop && 'ty-drop')} aria-hidden="true" data-bunting>
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 13.3 + 1} 1h11l-5.5 9.5Z`} className={FLAGS[i % FLAGS.length]} />)}
      <path d="M0 1h160" className="stroke-ink-3" strokeWidth="1.2" />
    </svg>
  );
}

/** Whose number it is, by shape: a round pebble for one seat, a pointed one for the other. */
export function SeatMark({ seat, size = 7, className }: { seat: Seat; size?: number; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 10 10" width={size} height={size} className={cx('block shrink-0', className)} aria-hidden="true">
      {seat === 0 ? <circle cx="5" cy="5" r="4.3" fill="currentColor" /> : <path d="M5 0.3 9.7 5 5 9.7 0.3 5Z" fill="currentColor" />}
    </svg>
  );
}

/** Five little dice in a row, for the strip and the ribbon. */
export function MiniDice({ dice, kept, size = 16, faces }: { dice: readonly number[]; kept?: readonly boolean[]; size?: number; faces?: readonly (number | null)[] }): ReactElement {
  return (
    <span className="flex shrink-0 gap-[3px]" aria-hidden="true">
      {dice.map((value, i) => {
        const shown = faces?.[i] ?? value;
        return (
          <span
            key={i} style={{ width: size, height: size }} data-mini={value}
            className={cx('flex items-center justify-center rounded-[4px] border', value < 1 ? 'border-dashed border-line-strong opacity-60' : 'bg-surface text-ink', value >= 1 && (kept?.[i] ? 'border-ink-2 bg-surface-2' : 'border-line-strong'))}
          >
            {value >= 1 && <PipFace value={shown} size={size - 2} decorative />}
          </span>
        );
      })}
    </span>
  );
}
