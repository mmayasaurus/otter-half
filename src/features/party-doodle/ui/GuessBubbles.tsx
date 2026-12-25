// Three dots; every used guess turns into a bubble with its text and its verdict in words.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { MAX_GUESSES } from '../config';
import type { Guess } from '../logic/types';

const WORDS = { hit: 'got it', warm: 'warm', miss: 'not that' } as const;
const LOOK = { hit: 'bg-good-soft text-ink', warm: 'bg-shell-soft text-ink', miss: 'bg-surface-2 text-ink-2' } as const;

export function GuessBubbles({ guesses, open = false }: { guesses: readonly Pick<Guess, 'text' | 'verdict'>[]; open?: boolean }) {
  const still = useReducedMotion();
  const left = open ? Math.max(0, MAX_GUESSES - guesses.length) : 0;
  if (!guesses.length && !left) return null;
  return (
    <ul aria-label="Guesses" data-testid="guesses" className="flex flex-wrap items-center justify-center gap-2">
      {guesses.map((g, i) => (
        <motion.li
          key={`${i}-${g.text}`}
          initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
          animate={still ? { opacity: 1 } : { opacity: 1, scale: 1, x: g.verdict === 'miss' ? [0, -6, 6, -3, 0] : 0, rotate: g.verdict === 'warm' ? [0, -3, 3, -1, 0] : 0 }}
          transition={{ duration: 0.35 }}
          className={cx('max-w-full rounded-2xl rounded-bl-md px-3 py-1.5 text-sm font-bold break-words', LOOK[g.verdict])}
        >
          {g.text} <span className="font-semibold text-ink-2">· {WORDS[g.verdict]}</span>
        </motion.li>
      ))}
      {Array.from({ length: left }, (_, i) => (
        <li key={`left-${i}`} aria-hidden="true" className="size-3 rounded-full border-2 border-line-strong" />
      ))}
      {left > 0 && <li className="sr-only">{left === 1 ? '1 guess left' : `${left} guesses left`}</li>}
    </ul>
  );
}
