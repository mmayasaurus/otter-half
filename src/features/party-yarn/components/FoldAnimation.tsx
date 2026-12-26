// The fold: a strip of paper goes over twice until only its tail shows (spec 8). And the strip that stays behind.
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';

const FOLD_S = 0.3;
export const FOLD_MS = 600;
const TUCK_MS = 5_000;

/** `text`: the line I just sent. It peeks out for five seconds and is then tucked away for good. */
export function FoldedPaper({ text, caption }: { text?: string; caption: string }) {
  const reduced = useReducedMotion();
  const [fresh] = useState(text !== undefined);
  const [tucked, setTucked] = useState(!fresh);
  useEffect(() => {
    if (!fresh) return undefined;
    sfx.play('flip');
    haptics.light();
    if (!reduced) sfx.play('flip', { delay: FOLD_S, pitch: 0.9 });
    const timer = setTimeout(() => setTucked(true), TUCK_MS);
    return () => clearTimeout(timer);
  }, [fresh, reduced]);
  const folds = fresh && !reduced;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="w-full max-w-[20rem]" style={{ perspective: '40rem' }}>
        <motion.div className="relative rounded-card shadow-card" initial={folds ? { paddingTop: '7rem' } : reduced && fresh ? { opacity: 0 } : false}
          animate={{ paddingTop: '1.5rem', opacity: 1 }} transition={reduced ? { duration: 0.15 } : { duration: FOLD_S * 2, ease: 'easeInOut' }}>
          {[0, 1].map((i) => (
            <motion.div key={i} aria-hidden="true" className={cx('absolute inset-x-0 h-14 origin-bottom border-b border-line bg-surface', i === 0 ? 'top-0 rounded-t-card' : 'top-14')}
              style={{ backfaceVisibility: 'visible' }}
              initial={folds ? { rotateX: 0, opacity: 1 } : { rotateX: -180, opacity: 0 }} animate={{ rotateX: -180, opacity: 0 }}
              transition={{ rotateX: { duration: FOLD_S, delay: i * FOLD_S, ease: 'easeIn' }, opacity: { duration: 0.01, delay: (i + 1) * FOLD_S } }} />
          ))}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-6 rounded-t-card bg-surface-2" style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 1rem) 100%, 1rem 100%)' }} />
          <div className="relative min-h-16 rounded-b-card bg-surface px-5 pb-4 pt-3">
            {tucked || !text ? (
              <div aria-hidden="true" className="flex flex-col gap-2.5 py-2"><span className="h-1 rounded-pill bg-line" /><span className="h-1 w-3/4 rounded-pill bg-line" /></div>
            ) : (
              <p className="line-clamp-3 font-display text-lg leading-snug [overflow-wrap:anywhere]">{text}</p>
            )}
          </div>
        </motion.div>
      </div>
      <p className="text-center text-sm font-semibold text-ink-2">{caption}</p>
    </div>
  );
}
