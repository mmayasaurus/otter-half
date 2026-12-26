// A glass tube the pair's tide rises in, with a tick for each band.
import { useId } from 'react';
import { motion } from 'motion/react';
import { cx } from '@/core/ui';

const TOP = 12;
const BOTTOM = 172;
const yOf = (value: number): number => BOTTOM - ((BOTTOM - TOP) * Math.max(0, Math.min(100, value))) / 100;

export function TideGauge({ value, filled, still, ms, pearl }: {
  /** 0..100 */
  value: number;
  filled: boolean;
  still: boolean;
  ms: number;
  pearl?: boolean;
}) {
  const clip = useId();
  const y = filled ? yOf(value) : BOTTOM + 14;
  return (
    <svg viewBox="0 0 64 188" className="block h-44 w-[60px] overflow-visible" aria-hidden="true">
      <clipPath id={clip}><rect x="14" y="6" width="36" height="174" rx="18" /></clipPath>
      <rect x="14" y="6" width="36" height="174" rx="18" fill="var(--oh-surface)" />
      <g clipPath={`url(#${clip})`}>
        <motion.g
          initial={still || !filled ? false : { y: BOTTOM + 14 }} animate={{ y }}
          transition={still ? { duration: 0 } : { duration: ms / 1000, ease: [0.3, 0.1, 0.2, 1] }}
        >
          <g className={cx(!still && 'dip-shimmer')}>
            <path d="M0 4 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V190 H0 Z" fill="color-mix(in srgb, var(--oh-cove) 72%, var(--oh-cove-soft))" />
            <path d="M-12 9 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V190 H-12 Z" fill="var(--oh-cove)" opacity="0.55" />
          </g>
        </motion.g>
      </g>
      {[40, 60, 80].map((mark) => (
        <path key={mark} d={`M39 ${yOf(mark)} H48`} stroke="var(--oh-line-strong)" strokeWidth="2" strokeLinecap="round" />
      ))}
      <rect x="14" y="6" width="36" height="174" rx="18" fill="none" stroke="var(--oh-line-strong)" strokeWidth="3" />
      <path d="M21 24 V74" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
      {pearl && (
        <motion.g
          initial={still ? false : { y: -56, opacity: 0 }}
          animate={still ? { y: yOf(value), opacity: 1 } : { y: [-56, yOf(value) + 2, yOf(value) - 14, yOf(value)], opacity: 1 }}
          transition={still ? { duration: 0 } : { duration: 0.9, times: [0, 0.55, 0.78, 1], ease: 'easeIn', opacity: { duration: 0.15 } }}
        >
          <circle cx="32" r="10" fill="color-mix(in srgb, var(--oh-pearl) 40%, #fff)" stroke="var(--oh-pearl)" strokeWidth="2" />
          <circle cx="28.6" cy="-3.4" r="2.8" fill="#fff" />
        </motion.g>
      )}
    </svg>
  );
}
