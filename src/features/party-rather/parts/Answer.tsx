// One side of an opened dilemma: the pick, the because, and how the guess went. Icons always come with words.
import { Check, Sparkles } from 'lucide-react';
import { cx } from '@/core/ui';

/** A label short enough for a table row. The options themselves are never cut. */
export function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

export function Because(p: { text: string; className?: string }) {
  return (
    <p className={cx('relative mt-3 rounded-[1rem] rounded-tl-[0.25rem] bg-surface-2 px-3 py-2 text-[0.9375rem] leading-snug text-ink [overflow-wrap:anywhere]', p.className)}>
      <span className="psk-sr-only">Because: </span>{p.text}
    </p>
  );
}

export function GuessChip(p: { about: string; guess: string; called: boolean }) {
  const Icon = p.called ? Check : Sparkles;
  return (
    <div className={cx('mt-3 rounded-[0.875rem] px-3 py-2 text-[0.8125rem] leading-snug text-ink', p.called ? 'bg-good-soft' : 'bg-pearl-soft')}>
      <p className="[overflow-wrap:anywhere]">Guessed {p.about} would pick: <span className="font-bold">{p.guess}</span></p>
      <p className="mt-1 flex items-center gap-1.5 font-extrabold">
        <Icon size={14} strokeWidth={3} aria-hidden="true" className={p.called ? 'text-good' : 'text-pearl'} />
        {p.called ? 'called it' : 'new discovery'}
      </p>
    </div>
  );
}

export function Side(p: { pick: string; note?: string; guess?: { about: string; text: string; called: boolean } }) {
  return (
    <>
      <p className="font-display text-[1.125rem] font-semibold leading-snug [overflow-wrap:anywhere] [hyphens:auto]">{p.pick}</p>
      {p.note ? <Because text={p.note} /> : null}
      {p.guess ? <GuessChip about={p.guess.about} guess={p.guess.text} called={p.guess.called} /> : null}
    </>
  );
}
