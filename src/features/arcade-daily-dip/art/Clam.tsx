// A clam in its owner's colour. Decorative: whatever it means is always written beside it.
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cx } from '@/core/ui';

const TOP = 'M6 43 C6 20 26 6 48 6 C70 6 90 20 90 43 C86 48.5 79 48.5 76 44 C72 49.5 65 49.5 62 44.5 C58 50 51 50 48 45 C45 50 38 50 34 44.5 C31 49.5 24 49.5 20 44 C17 48.5 10 48.5 6 43 Z';
const RIBS = 'M48 10 V43 M36 11.5 C31 20 29 32 31 43 M60 11.5 C65 20 67 32 65 43 M25 16.5 C18 24 15 33 17 42 M71 16.5 C78 24 81 33 79 42';
const BOWL = 'M6 45 C10 49.5 17 49.5 20 46 C24 51 31 51 34 46.5 C38 51.5 45 51.5 48 47 C51 51.5 58 51.5 62 46.5 C65 51 72 51 76 46 C79 49.5 86 49.5 90 45 C88 63 70 73 48 73 C26 73 8 63 6 45 Z';
const BOWL_RIBS = 'M48 51 V70 M34 51 C33 58 35 65 38 69 M62 51 C63 58 61 65 58 69 M20 51 C21 57 24 62 28 66 M76 51 C75 57 72 62 68 66';

export function Clam({ color, look, wiggle, bubble, still, size = 92, inside }: {
  /** The member's own colour. */
  color: string;
  /** 'empty' is a sandy hollow where a shell will sit. */
  look: 'closed' | 'open' | 'empty';
  wiggle?: boolean;
  bubble?: boolean;
  still?: boolean;
  size?: number;
  inside?: ReactNode;
}) {
  const height = size * 0.86;
  if (look === 'empty') {
    return (
      <span className="relative flex items-end justify-center" style={{ width: size, height }} aria-hidden="true">
        <svg viewBox="0 0 96 82" width={size} height={height}>
          <ellipse cx="48" cy="58" rx="37" ry="14" fill="var(--oh-surface)" opacity="0.4" />
          <ellipse cx="48" cy="58" rx="37" ry="14" fill="none" stroke="var(--oh-ink-2)" strokeWidth="2.2" strokeDasharray="5 6" strokeLinecap="round" opacity="0.7" />
        </svg>
      </span>
    );
  }
  const open = look === 'open';
  const edge = `color-mix(in srgb, ${color} 62%, #14282b)`;
  const main = `color-mix(in srgb, ${color} 78%, #fff6e4)`;
  return (
    <span className="relative block" style={{ width: size, height }} aria-hidden="true">
      <span className={cx('block', wiggle && !still && 'dip-wiggle')}>
        <svg viewBox="0 0 96 82" width={size} height={height} className="overflow-visible">
          <ellipse cx="48" cy="75" rx="36" ry="5" fill="#14282b" opacity="0.16" />
          <motion.g
            initial={false}
            animate={open ? { y: -14, scaleY: 0.82, scaleX: 1.02 } : { y: 0, scaleY: 1, scaleX: 1 }}
            transition={still ? { duration: 0.15 } : { type: 'spring', visualDuration: 0.42, bounce: 0.5 }}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
          >
            <path d={TOP} fill={main} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
            <path d={RIBS} fill="none" stroke={edge} strokeWidth="2" strokeLinecap="round" opacity="0.45" />
            <path d="M17 30 C21 21 28 15.5 37 13" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity="0.55" />
          </motion.g>
          <motion.g initial={false} animate={{ opacity: open ? 1 : 0 }} transition={{ duration: 0.15 }}>
            <ellipse cx="48" cy="44" rx="39" ry="13.5" fill="#fff6e8" stroke={edge} strokeWidth="2.6" />
            <ellipse cx="48" cy="46" rx="31" ry="8.5" fill={`color-mix(in srgb, ${color} 24%, #fff6e8)`} />
            <circle cx="48" cy="42" r="7" fill="#fffdf8" stroke={`color-mix(in srgb, ${color} 45%, #fff)`} strokeWidth="1.4" />
            <circle cx="45.6" cy="39.6" r="2" fill="#fff" />
          </motion.g>
          <path d={BOWL} fill={`color-mix(in srgb, ${color} 90%, #14282b)`} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
          <path d={BOWL_RIBS} fill="none" stroke={edge} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        </svg>
      </span>
      {bubble && !still && (
        <span className="dip-bubble absolute left-[58%] top-[34%] block size-3 rounded-pill border-2 border-surface bg-surface/50" />
      )}
      {inside}
    </span>
  );
}

/** Each partner has a wave of their own, the same one on both phones, so a bar never depends on its colour alone. */
export function MemberGlyph({ mark, size = 14 }: { mark: 'curl' | 'zigzag'; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      {mark === 'curl'
        ? <path d="M1 11 C4 3 8 3 9 7 C9.6 9.6 7 10.4 6.4 8.8 M9 11 H15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        : <path d="M1 10 L4.5 5.5 L8 10 L11.5 5.5 L15 10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

const WAVES = { calm: 1, rolling: 2, choppy: 3 } as const;
/** One, two or three waves: the comfort level a score was made at. */
export function ComfortWaves({ level, className }: { level: 'calm' | 'rolling' | 'choppy'; className?: string }) {
  const n = WAVES[level] ?? 2;
  return (
    <svg viewBox="0 0 22 16" width="22" height="16" role="img" aria-label={level} className={className}>
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i} d={`M2 ${8 + (i - (n - 1) / 2) * 5} q4.5 -4 9 0 t9 0`} fill="none" stroke="currentColor"
          strokeWidth="1.9" strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
