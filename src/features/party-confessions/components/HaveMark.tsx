// "Has" or "Hasn't", and how the guess about it went. Every state is an icon plus words.
import { Check, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { Have } from '../logic/types';
import { ShellGlyph } from './glyphs';

export const HAVE_WORD: Record<Have, string> = { have: 'Has', havent: "Hasn't" };

export function HaveMark(p: { have: Have; guess?: { about: string; said: Have; called: boolean } }) {
  const reduced = useReducedMotion();
  const has = p.have === 'have';
  return (
    <div className="flex flex-col items-center gap-1 pt-1 text-center">
      <motion.span className={has ? 'text-accent' : 'text-ink-3'} initial={reduced ? false : { scale: 0.7, rotate: has ? -12 : 0 }} animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 14 }}>
        <ShellGlyph full={has} size={46} />
      </motion.span>
      <p className="font-display text-[1.375rem] font-semibold leading-tight">{HAVE_WORD[p.have]}</p>
      {p.guess ? (
        <div className={cx('mt-1.5 w-full rounded-[0.875rem] px-2.5 py-2 text-[0.8125rem] leading-snug text-ink', p.guess.called ? 'bg-good-soft' : 'bg-pearl-soft')}>
          <p className="[overflow-wrap:anywhere]">Guessed {p.guess.about}: <b>{HAVE_WORD[p.guess.said].toLowerCase()}</b></p>
          <p className="mt-1 flex items-center justify-center gap-1.5 font-extrabold">
            {p.guess.called ? <Check size={14} strokeWidth={3} aria-hidden="true" className="flex-none text-good" /> : <Sparkles size={14} strokeWidth={3} aria-hidden="true" className="flex-none text-pearl" />}
            {p.guess.called ? 'called it' : 'new discovery'}
          </p>
        </div>
      ) : null}
    </div>
  );
}
