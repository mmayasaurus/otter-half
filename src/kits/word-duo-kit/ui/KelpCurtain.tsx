// Two panels of kelp that meet in the middle. The panels are wider than half, so their wavy edges interlock.
import { motion } from 'motion/react';
import { cx } from '@/core/ui';
import { REVEAL } from '../config';

const VARS = cx(
  '[--kelp-back:color-mix(in_oklab,var(--oh-primary)_92%,black)] [--kelp-mid:var(--oh-primary)] [--kelp-front:color-mix(in_oklab,var(--oh-primary)_78%,var(--oh-good))]',
  '[--kelp-rib:color-mix(in_oklab,var(--oh-primary)_70%,var(--oh-surface))]',
  'dark:[--kelp-back:color-mix(in_oklab,var(--oh-primary)_20%,var(--oh-bg))] dark:[--kelp-mid:color-mix(in_oklab,var(--oh-primary)_30%,var(--oh-bg))]',
  'dark:[--kelp-front:color-mix(in_oklab,var(--oh-good)_34%,var(--oh-bg))] dark:[--kelp-rib:color-mix(in_oklab,var(--oh-primary)_52%,var(--oh-bg))]',
);

/** One frond: a wavy ribbon from top to bottom, centred on x. */
function frond(x: number, half: number, phase: number): string {
  const at = (y: number, side: number): string => `${(x + side * half + Math.sin(y / 17 + phase) * 4).toFixed(1)} ${y}`;
  const ys = Array.from({ length: 23 }, (_, i) => i * 10 - 10);
  return `M${ys.map((y) => at(y, -1)).join('L')}L${[...ys].reverse().map((y) => at(y, 1)).join('L')}Z`;
}

const BACK = [6, 34, 62, 88].map((x, i) => frond(x, 11, i * 1.7));
const FRONT = [20, 48, 76].map((x, i) => frond(x, 8.5, 2 + i * 2.1));
const RIBS = [20, 48, 76].map((x, i) => frond(x, 0.7, 2 + i * 2.1));

function Panel({ side, parted, still }: { side: 'left' | 'right'; parted: boolean; still: boolean }) {
  const away = side === 'left' ? '-108%' : '108%';
  return (
    <motion.div
      className={cx('absolute inset-y-0 w-[56%]', side === 'left' ? 'left-0' : 'right-0')}
      initial={false}
      animate={still ? { opacity: parted ? 0 : 1, x: 0 } : { x: parted ? away : '0%', opacity: 1 }}
      transition={still ? { duration: REVEAL.fade / 1000 } : { duration: parted ? REVEAL.curtain / 1000 : 0.3, ease: parted ? [0.6, -0.12, 0.3, 1] : 'easeOut' }}
    >
      <svg viewBox="0 0 100 200" preserveAspectRatio="none" className={cx('h-full w-full', side === 'right' && '-scale-x-100')}>
        <rect width="88" height="200" fill="var(--kelp-back)" />
        {BACK.map((d) => <path key={d} d={d} fill="var(--kelp-mid)" />)}
        {FRONT.map((d) => <path key={d} d={d} fill="var(--kelp-front)" />)}
        {RIBS.map((d) => <path key={d} d={d} fill="var(--kelp-rib)" opacity="0.7" />)}
      </svg>
    </motion.div>
  );
}

export function KelpCurtain({ parted, still, shimmer }: { parted: boolean; still: boolean; shimmer: boolean }) {
  return (
    <div className={cx('pointer-events-none absolute inset-0 overflow-hidden rounded-card', VARS)} aria-hidden="true">
      <Panel side="right" parted={parted} still={still} />
      <Panel side="left" parted={parted} still={still} />
      {shimmer && !still && (
        <motion.div
          className="absolute inset-y-0 -left-1/3 w-1/3 bg-linear-to-r from-transparent via-white/20 to-transparent"
          animate={{ x: ['0%', '420%'] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.6 }}
        />
      )}
    </div>
  );
}
