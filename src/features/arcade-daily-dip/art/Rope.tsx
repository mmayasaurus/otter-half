// The Kelp Tug rope: two strands, a kelp bow, and the frond that co-op wins grow. All decorative.
import { motion } from 'motion/react';
import { cx } from '@/core/ui';
import { ROPE_STEP_PX } from '../logic/weekly';

const W = 280;
const MID = W / 2;

export function Rope({ offset, slack, still }: { offset: number; slack: boolean; still: boolean }) {
  const y = 24;
  const taut = `M2 ${y} H${W - 2}`;
  const sag = `M2 16 C70 44 210 44 ${W - 2} 16`;
  const d = slack ? sag : taut;
  const bowY = slack ? 37 : y;
  return (
    <svg viewBox={`0 0 ${W} 56`} className={cx('block w-full overflow-visible', slack && !still && 'dip-sway')} aria-hidden="true">
      {!slack && <path d={`M${MID} 8 V44`} stroke="var(--oh-line-strong)" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />}
      <path d={d} fill="none" stroke="color-mix(in srgb, var(--oh-shell) 60%, var(--oh-ink))" strokeWidth="9" strokeLinecap="round" />
      <path d={d} fill="none" stroke="color-mix(in srgb, var(--oh-shell) 42%, var(--oh-shell-soft))" strokeWidth="6" strokeLinecap="round" />
      <path d={d} fill="none" stroke="color-mix(in srgb, var(--oh-shell) 72%, var(--oh-ink))" strokeWidth="6" strokeDasharray="2 8" opacity="0.6" />
      {/* Positive offset is toward me, and I stand on the left. */}
      <motion.g
        initial={false}
        animate={{ x: MID - offset * ROPE_STEP_PX, y: bowY }}
        transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.5, bounce: 0.45 }}
      >
        <g stroke="color-mix(in srgb, var(--oh-good) 70%, var(--oh-ink))" strokeWidth="1.8" strokeLinejoin="round" fill="var(--oh-good)">
          <path d="M-2 3 C-8 10 -9 17 -6 23 C-1 18 1 11 1 4 Z" /><path d="M2 3 C8 9 11 15 10 21 C4 18 0 11 -1 4 Z" />
          <path d="M0 0 C-7 -13 -19 -13 -19 -3 C-19 6 -8 7 0 0 Z" /><path d="M0 0 C7 -13 19 -13 19 -3 C19 6 8 7 0 0 Z" />
          <circle r="5" />
        </g>
        <path d="M-15 -4 C-14 -8 -10 -8 -7 -5 M14 -5 C12 -8 9 -7 7 -5" fill="none" stroke="var(--oh-good-soft)" strokeWidth="1.8" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
}

/** One leaf per co-op win, left to right, alternately above and below the stem. */
export function Frond({ leaves, still }: { leaves: number; still: boolean }) {
  const reach = 14 + Math.max(leaves, 1) * 16;
  return (
    <svg viewBox="0 0 220 40" className="block h-9 w-full max-w-56" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <path d={`M4 20 C40 16 60 24 ${reach} 20`} fill="none" stroke="var(--oh-good)" strokeWidth="3.4" strokeLinecap="round" />
      {Array.from({ length: leaves }, (_, i) => {
        const x = 14 + i * 16;
        const up = i % 2 === 0;
        return (
          <motion.path
            key={i} d={up ? `M${x} 20 C${x} 10 ${x + 7} 4 ${x + 14} 3 C${x + 15} 11 ${x + 10} 19 ${x} 20 Z` : `M${x} 20 C${x} 30 ${x + 7} 36 ${x + 14} 37 C${x + 15} 29 ${x + 10} 21 ${x} 20 Z`}
            fill={`color-mix(in srgb, var(--oh-good) ${up ? 88 : 68}%, var(--oh-good-soft))`}
            initial={still ? false : { scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: still ? 0 : 0.3, delay: still ? 0 : i * 0.03 }}
            style={{ transformBox: 'fill-box', transformOrigin: up ? '0% 100%' : '0% 0%' }}
          />
        );
      })}
    </svg>
  );
}

export function KelpCrown() {
  return (
    <svg viewBox="0 0 34 18" width="30" height="16" className="absolute -top-2.5 left-1/2 -translate-x-1/2" aria-hidden="true">
      <path d="M3 15 C1 9 2 5 5 2 C8 5 9 8 9 10 C10 5 13 2 17 1 C21 2 24 5 25 10 C25 8 26 5 29 2 C32 5 33 9 31 15 C22 18 12 18 3 15 Z" fill="var(--oh-good)" stroke="color-mix(in srgb, var(--oh-good) 66%, var(--oh-ink))" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="17" cy="11" r="2.4" fill="var(--oh-shell-soft)" />
    </svg>
  );
}
