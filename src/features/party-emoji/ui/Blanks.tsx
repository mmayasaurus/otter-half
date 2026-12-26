// The phrase as blanks: little words printed, the others as a row of dashes with their count. It wraps between words,
// never inside one.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { blanksLabel } from '../logic/board';
import type { Blank } from '../logic/board';

export function Blanks({ blanks }: { blanks: readonly Blank[] }) {
  const still = useReducedMotion();
  const longest = Math.max(1, ...blanks.map((b) => ('n' in b ? b.n : 0)));
  // the longest word has to fit a 360 px phone
  const dash = longest > 14 ? '0.8rem' : longest > 11 ? '1.05rem' : longest > 8 ? '1.3rem' : '1.5rem';
  return (
    <div role="img" aria-label={blanksLabel(blanks)} data-testid="blanks" className="flex flex-wrap items-start justify-center gap-x-4 gap-y-2">
      {blanks.map((b, i) => {
        if ('w' in b) return <span key={i} aria-hidden="true" className="font-display text-2xl leading-9 text-ink">{b.w}</span>;
        if (b.found) {
          return (
            <motion.span key={`${i}-found`} aria-hidden="true" initial={{ opacity: 0, ...(still ? {} : { clipPath: 'inset(0 100% 0 0)' }) }} animate={{ opacity: 1, ...(still ? {} : { clipPath: 'inset(0 0% 0 0)' }) }}
              transition={{ duration: still ? 0.12 : 0.38 }} className="rounded-lg bg-good-soft px-2 font-display text-2xl leading-9 text-ink underline decoration-good decoration-[3px] underline-offset-4">{b.found}</motion.span>
          );
        }
        return (
          <span key={i} aria-hidden="true" className="flex flex-col items-center gap-1">
            <span className="flex h-9 items-end gap-[3px]">
              {Array.from({ length: b.n }, (_, j) => <span key={j} className="h-7 rounded-t-md rounded-b-sm border-b-[3px] border-ink-2 bg-surface-2" style={{ width: dash }} />)}
            </span>
            <span className="nums text-xs leading-none font-bold text-ink-2">{b.n}</span>
          </span>
        );
      })}
    </div>
  );
}
