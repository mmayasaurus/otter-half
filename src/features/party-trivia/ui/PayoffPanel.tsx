// What you get for answering, right or not: the answer in words and one line worth repeating to someone.
import { useEffect, useRef } from 'react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import { EASY, HARD, MEDIUM, NUMBERS } from '../decks';
import type { StepItem } from '../logic/types';
import { WaveGlyph } from './glyphs';
import './trivia.css';

export const deckOf = (step: StepItem) => (step.num ? NUMBERS : [EASY, MEDIUM, HARD][step.d - 1]!);
export const withUnit = (n: number, unit?: string): string => `${n.toLocaleString('en-GB')}${unit ? ` ${unit}` : ''}`;
export const answerText = (step: StepItem): string => (step.num ? withUnit(step.num.value, step.num.unit) : step.opts[step.a]);

/** "It was "Warm up"." The options are phrases, so they stand in quotation marks; numbers do not. */
export const wasLine = (step: StepItem): string =>
  (step.num ? `It was ${answerText(step)}.` : `It was "${answerText(step).replace(/[.?!]$/, '')}".`);

export function verdictLine(step: StepItem, correct: boolean | null): string {
  if (correct) return 'Correct.';
  return `${correct === null ? '' : 'Not this time. '}${wasLine(step)}`;
}

export function PayoffPanel({ step, correct, headline, extra, sound = true }: {
  step: StepItem;
  /** null: nobody's verdict, just the answer (a watcher, or a number). */
  correct: boolean | null;
  headline?: string;
  extra?: string;
  sound?: boolean;
}) {
  const played = useRef(false);
  useEffect(() => {
    if (!sound || played.current || correct === null) return;
    played.current = true;
    if (correct) {
      sfx.play('success');
      haptics.success();
    } else {
      sfx.play('splash', { volume: 0.35 });
    }
  }, [sound, correct]);
  return (
    <div data-payoff={correct === null ? 'answer' : correct ? 'right' : 'miss'} role="status" className={cx('rounded-card border-2 bg-surface p-4', sound && 'tt-rise', correct ? 'border-good' : 'border-line')}
      style={sound ? { animationDelay: '220ms' } : undefined}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold leading-snug text-ink">{headline ?? verdictLine(step, correct)}</p>
          {extra ? <p className="mt-1 text-sm font-bold text-ink-2">{extra}</p> : null}
        </div>
        <span className="-mr-2 -mt-2"><CardMenu deck={deckOf(step)} cardId={step.id} /></span>
      </div>
      <p className="mt-2 flex gap-2.5 text-base leading-relaxed text-ink">
        <WaveGlyph className="mt-1.5 flex-none text-tone" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{step.explain}</span>
      </p>
    </div>
  );
}
