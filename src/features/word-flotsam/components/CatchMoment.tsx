// The big moment: all seven letters lift out of the sand together. It never gets in the way of the next word.
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import { LetterTile } from '@/kits/word-play-kit';

const STAYS_MS = 1900;

export function CatchMoment({ word, line, onOver }: { word: string; line: string; onOver(): void }) {
  const me = useMe();
  const still = useReducedMotion();
  const over = useRef(onOver);
  useEffect(() => {
    over.current = onOver;
  });
  useEffect(() => {
    sfx.play('levelup');
    haptics.success();
    if (!still) celebrate('stars', { count: 26 });
    const timer = setTimeout(() => over.current(), STAYS_MS);
    return () => clearTimeout(timer);
  }, [still]);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 z-20 flex justify-center" data-testid="catch-moment">
      <motion.div
        className="flex w-full max-w-sm items-center gap-2 rounded-card border-2 border-accent bg-accent-soft p-3 shadow-pop"
        initial={still ? { opacity: 0 } : { opacity: 0, y: -30, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={still ? { duration: 0.15 } : { type: 'spring', stiffness: 320, damping: 18 }}
      >
        <motion.span initial={still ? false : { y: 40 }} animate={{ y: 0 }} transition={{ delay: 0.1, type: 'spring', stiffness: 260, damping: 14 }} aria-hidden="true">
          <OtterAvatar look={me.otter} size={56} mood="excited" />
        </motion.span>
        <span className="min-w-0 grow">
          <span className="grid grid-cols-7 gap-1" aria-hidden="true">
            {[...word].map((ch, i) => (
              <motion.span key={i} initial={still ? false : { y: 26, scale: 0.6 }} animate={{ y: 0, scale: 1 }} transition={{ delay: 0.03 * i, type: 'spring', stiffness: 420, damping: 16 }}>
                <LetterTile letter={ch} size="fill" index={i} />
              </motion.span>
            ))}
          </span>
          <span className="mt-1.5 block text-center font-display leading-tight font-bold">{line}</span>
        </span>
      </motion.div>
    </div>
  );
}
