// The guesses so far as small bubbles; the words that are in the phrase stand out by a line as well as a tint.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { normalizeGuess } from '@/kits/party-play-kit';

export function Guesses({ guesses, warm, solved = false, title }: {
  guesses: readonly string[];
  /** for each guess, its words that are in there */
  warm?: readonly (readonly string[])[];
  /** the last one got it */
  solved?: boolean;
  title?: string;
}) {
  const still = useReducedMotion();
  if (!guesses.length) return null;
  return (
    <section className="flex flex-col items-center gap-2" aria-label={title ?? 'Guesses so far'}>
      {title && <h3 className="text-sm font-bold text-ink-2">{title}</h3>}
      <ol className="flex flex-wrap items-center justify-center gap-2" data-testid="guesses">
        {guesses.map((g, i) => {
          const found = warm?.[i] ?? [];
          const got = solved && i === guesses.length - 1;
          return (
            <motion.li key={`${i}-${g}`} initial={still ? { opacity: 0 } : { opacity: 0, y: -22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: still ? 0.12 : 0.35 }}
              className={cx('max-w-full rounded-2xl rounded-bl-md px-3 py-1.5 text-[0.9375rem] font-bold [overflow-wrap:anywhere] text-ink', got ? 'bg-good-soft' : 'bg-surface-2')}>
              {g.split(' ').map((w, j) => (
                <span key={j}>{j > 0 && ' '}{!got && found.some((f) => normalizeGuess(f) === normalizeGuess(w))
                  ? <mark className="rounded bg-good-soft px-0.5 text-ink underline decoration-good decoration-2 underline-offset-2">{w}</mark> : w}</span>
              ))}
              {!got && found.length > 0 && <span className="sr-only">, found: {found.join(' and ')}</span>}
              {got && <span aria-label=", got it"> ✓</span>}
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
