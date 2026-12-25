// Four answers. A radio group while I choose; a plain, fully worded list once the answer is known.
import { useRef, type KeyboardEvent } from 'react';
import { haptics } from '@/core/fx';
import { cx } from '@/core/ui';
import { PartnerOtter, type Who } from '@/kits/party-stage-kit';
import type { StepItem } from '../logic/types';
import { CrossGlyph, TickGlyph } from './glyphs';

export interface Reveal {
  /** Who picked what. The first entry is me whenever I answered. */
  picks: { who: Who; pick: number | null; me: boolean }[];
  /** Play the little entrance; false for history views. */
  fresh?: boolean;
}
export interface OptionListProps {
  step: StepItem;
  value?: number | null;
  onChange?: (index: number) => void;
  /** Washed away by half and half. */
  hidden?: readonly number[];
  reveal?: Reveal;
  disabled?: boolean;
  /** Locked in, waiting for the outcome. */
  locked?: boolean;
  /** The option my partner is weighing up. */
  eye?: { opt: number; name: string } | null;
}

const ROW = 'flex min-h-14 w-full items-center gap-3 rounded-control border-2 px-3.5 py-2.5 text-left text-base font-semibold leading-snug [overflow-wrap:anywhere]';

function Washed() {
  return (
    <div data-option="washed" className="flex min-h-9 items-center justify-center rounded-control border-2 border-dashed border-line px-3 text-sm italic text-ink-3">
      washed away
    </div>
  );
}

function RevealedRow({ step, index, reveal }: { step: StepItem; index: number; reveal: Reveal }) {
  const correct = index === step.a;
  const here = reveal.picks.filter((p) => p.pick === index);
  const notes = [
    ...(correct ? ['Correct answer'] : []),
    ...here.map((p) => (p.me ? 'Your pick' : `${p.who.name}'s pick`)),
  ];
  const mineRight = correct && here.some((p) => p.me);
  return (
    <li data-option={correct ? 'correct' : here.length ? 'missed' : 'other'}
      className={cx(ROW, correct ? 'border-good bg-good-soft text-ink' : here.length ? 'border-line-strong bg-surface text-ink' : 'border-line bg-surface text-ink-2',
        reveal.fresh && correct && (mineRight ? 'tt-ripple' : 'tt-lift'))}>
      <span className={cx('flex h-6 w-6 flex-none items-center justify-center', correct ? 'text-good' : 'text-ink-3')}>
        {correct ? <TickGlyph /> : here.length ? <CrossGlyph /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block">{step.opts[index]}</span>
        {notes.length ? <span className="block text-sm font-bold text-ink-2">{notes.join(' · ')}</span> : null}
      </span>
      {here.length ? (
        <span className="flex flex-none -space-x-2" aria-hidden="true">
          {here.map((p) => <PartnerOtter key={p.who.id} who={p.who} size={28} silent />)}
        </span>
      ) : null}
    </li>
  );
}

export function OptionList({ step, value = null, onChange, hidden = [], reveal, disabled, locked, eye }: OptionListProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  if (reveal) {
    return (
      <ul className="flex flex-col gap-2.5" aria-label="The four answers">
        {step.opts.map((_, index) => (hidden.includes(index) ? <li key={index}><Washed /></li>
          : <RevealedRow key={index} step={step} index={index} reveal={reveal} />))}
      </ul>
    );
  }
  const live = [0, 1, 2, 3].filter((i) => !hidden.includes(i));
  const readOnly = !onChange;
  const stop = value !== null && live.includes(value) ? value : live[0];
  const choose = (index: number): void => {
    if (readOnly || disabled) return;
    haptics.tap();
    onChange(index);
  };
  const onKey = (event: KeyboardEvent, index: number): void => {
    const dir = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    event.preventDefault();
    const next = live[(live.indexOf(index) + dir + live.length) % live.length]!;
    refs.current[next]?.focus();
    choose(next);
  };
  return (
    <div role={readOnly ? 'list' : 'radiogroup'} aria-label="Answers" className="flex flex-col gap-2.5">
      {step.opts.map((text, index) => {
        if (hidden.includes(index)) return <Washed key={index} />;
        const chosen = value === index;
        const watched = eye?.opt === index;
        const look = cx(ROW, 'transition-colors duration-150',
          chosen ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink',
          watched && 'border-dashed border-line-strong', locked && chosen && 'tt-squash');
        const dot = (
          <span aria-hidden="true" className={cx('flex h-6 w-6 flex-none items-center justify-center rounded-full border-2', chosen ? 'border-primary' : 'border-line-strong')}>
            {chosen ? <span className="h-3 w-3 rounded-full bg-primary" /> : null}
          </span>
        );
        if (readOnly) {
          return (
            <div key={index} role="listitem" data-option="read" className={look}>
              <span className="min-w-0 flex-1">{text}</span>
              {watched ? <span className="flex-none text-sm font-bold text-ink-2">{eye!.name} is looking here</span> : null}
            </div>
          );
        }
        return (
          <button key={index} ref={(el) => { refs.current[index] = el; }} type="button" role="radio" aria-checked={chosen}
            data-option={chosen ? 'chosen' : 'idle'} tabIndex={index === stop ? 0 : -1} disabled={disabled || locked}
            onClick={() => choose(index)} onKeyDown={(event) => onKey(event, index)}
            className={cx(look, 'shadow-card active:translate-y-px disabled:shadow-none')}>
            {dot}
            <span className="min-w-0 flex-1">{text}</span>
          </button>
        );
      })}
    </div>
  );
}
