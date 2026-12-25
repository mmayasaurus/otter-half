import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { duoLine } from '../strings';

const PEBBLES = [
  'M4 16 C3 8 10 3 18 4 C27 5 31 11 30 18 C29 25 22 28 14 27 C8 26 5 22 4 16 Z',
  'M3 17 C4 9 12 5 20 6 C28 7 32 13 30 20 C28 26 19 28 12 26 C6 25 2 22 3 17 Z',
  'M5 14 C7 6 15 3 22 6 C29 9 32 16 29 22 C26 28 17 29 10 26 C5 24 3 20 5 14 Z',
];

/** Three pebbles under a loading line, for the moment a puzzle is being made or fetched. */
export function PuzzleShimmer({ puzzleKey = '' }: { puzzleKey?: string }) {
  const still = useReducedMotion();
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="font-display text-lg text-ink-2 text-balance">{duoLine('puzzle.loading', puzzleKey)}</p>
      <div className="flex gap-3" aria-hidden="true">
        {PEBBLES.map((d, i) => (
          <motion.svg
            key={d} viewBox="0 0 34 32" className="w-9 fill-primary"
            initial={false}
            animate={still ? { opacity: 0.6 } : { opacity: [0.25, 0.9, 0.25], y: [0, -4, 0] }}
            transition={still ? undefined : { duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: 'easeInOut' }}
          >
            <path d={d} />
          </motion.svg>
        ))}
      </div>
    </div>
  );
}
