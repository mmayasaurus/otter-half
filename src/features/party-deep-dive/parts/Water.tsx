import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { Depth } from '../logic/plan';
import '../dive.css';

/** The deep end: kelp teal by day. In Night Cove the primary is the brightest colour there is, so it goes darker instead. */
export const DEEP_FLAT = 'bg-primary text-primary-ink dark:bg-[color-mix(in_oklab,var(--oh-bg)_55%,black)] dark:text-ink';
export const DEEP_WAVE = 'text-primary dark:text-[color-mix(in_oklab,var(--oh-bg)_55%,black)]';

const TINT: Record<Depth, string> = {
  1: 'bg-surface text-ink', 2: 'bg-primary-soft text-ink', 3: 'bg-play-soft text-ink', 4: `${DEEP_FLAT} dark:ring-2 dark:ring-inset dark:ring-primary/35`,
};
/** left %, size in rem, seconds per rise, delay */
const BUBBLES = [[9, 0.9, 13, 0], [27, 0.55, 10, 5], [52, 1.2, 16, 2.5], [74, 0.7, 11, 7.5], [91, 1, 14, 4]] as const;

/** The band of water a card lies in. It darkens as the dive goes down and clears for the closing card. */
export function Water({ depth, closing = false, children }: { depth: Depth; closing?: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <div data-depth={depth} className={cx('dd-water -mx-4 -mt-1 flex flex-col gap-4 rounded-card px-4 py-5', TINT[closing ? 1 : depth])}>
      {closing ? <span aria-hidden="true" className={cx('dd-rays', !still && 'dd-sway')} /> : null}
      {still ? null : BUBBLES.map(([left, size, time, delay]) => (
        <span key={left} aria-hidden="true" className="dd-bubble"
          style={{ left: `${left}%`, width: `${size}rem`, height: `${size}rem`, animationDuration: `${time}s`, animationDelay: `${delay}s` }} />
      ))}
      {children}
    </div>
  );
}

/** Each new card slides in; the closing one rises from below, with a splash. */
export function CardIn({ id, closing = false, bottle = false, children }: { id: string; closing?: boolean; bottle?: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const played = useRef('');
  useEffect(() => {
    if (played.current === id) return;
    played.current = id;
    if (closing) sfx.play('splash');
    else if (bottle) sfx.play('pop', { pitch: 0.8 });
  }, [id, closing, bottle]);
  return (
    <motion.div key={id} initial={still ? { opacity: 0 } : { opacity: 0, y: closing ? 90 : 18 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: still ? 0.15 : closing ? 0.7 : 0.35, ease: 'easeOut' }}>
      {children}
    </motion.div>
  );
}
