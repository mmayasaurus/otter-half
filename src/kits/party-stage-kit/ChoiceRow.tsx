// "Which one?" as big tiles. Real radio semantics; an optional free-text answer sits outside the group.
import { useRef, useState } from 'react';
import type { JSX } from 'react';
import { Check, Pencil } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useStageLabels } from './labels';
import { choiceLayout } from './logic';
import type { ChoiceLayout } from './logic';
import { NoteField } from './NoteField';
import { cx, useLargeText, useMotion } from './parts';
import type { ChoiceRowProps } from './types';
import { useRadioGroup } from './useRadioGroup';

const GRID: Record<ChoiceLayout, string> = {
  two: 'grid grid-cols-2 gap-3', four: 'grid grid-cols-2 gap-2.5', stack: 'grid grid-cols-1 gap-2',
};
const TILE: Record<ChoiceLayout, string> = {
  two: 'min-h-[6rem] flex-col items-center justify-center px-3 py-4 text-center text-[1.125rem]',
  four: 'min-h-[4rem] flex-col items-center justify-center px-3 py-3 text-center text-[1rem]',
  stack: 'min-h-[3.25rem] flex-row items-center justify-between gap-3 px-4 py-2.5 text-left text-[1rem]',
};

/** In a corner it straddles the edge, so it never sits on the words. */
function Tick(p: { corner: boolean }): JSX.Element {
  return (
    <span aria-hidden="true" className={cx('flex h-[1.375rem] w-[1.375rem] flex-none items-center justify-center rounded-full bg-primary text-primary-ink',
      p.corner && 'absolute -right-2 -top-2 ring-2 ring-bg')}>
      <Check size={14} strokeWidth={3.5} />
    </span>
  );
}

export function ChoiceRow<T extends string>(p: ChoiceRowProps<T>): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const [squashed, setSquashed] = useState<T | null>(null);
  // Open from the start with a restored answer: clearing the text must not take the field away mid-edit.
  const [opened, setOpened] = useState((p.allowOther?.value ?? '') !== '');
  const focusOther = useRef(false);

  // Two columns cannot hold words at a very large text size.
  const large = useLargeText();
  const layout = large ? 'stack' : choiceLayout(p.options.length, p.layout);
  const other = p.allowOther;
  const otherText = other?.value ?? '';
  const otherActive = other !== undefined && otherText !== '';
  // A non-empty other answer IS the choice: no tile renders as selected, whatever `value` says.
  const selected = otherActive ? undefined : p.value;
  const radio = useRadioGroup(p.options.map((o) => o.id), selected);
  const otherOpen = other !== undefined && (opened || otherActive);
  const otherLabel = other?.label ?? labels.other;

  const pick = (id: T) => {
    if (p.disabled || selected === id) return;
    if (other) {
      if (otherText !== '') other.onChange('');
      setOpened(false);
    }
    setSquashed(id);
    p.onPick(id);
    haptics.tap();
  };

  return (
    <div data-stage="ChoiceRow" data-layout={layout} className="flex flex-col gap-2.5">
      <div role="radiogroup" aria-label={p.label ?? labels.choices} aria-disabled={p.disabled || undefined} className={GRID[layout]}>
        {p.options.map((o) => {
          const on = selected === o.id;
          return (
            <button key={o.id} type="button" {...radio(o.id)} data-on={on} aria-disabled={p.disabled || undefined}
              onClick={() => pick(o.id)}
              className={cx('relative flex min-w-0 rounded-[1.125rem] border-[3px] font-bold leading-snug text-ink shadow-card',
                TILE[layout],
                on ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
                p.disabled && !on && 'opacity-60',
                on && motion && squashed === o.id && 'psk-squash')}>
              <span className={cx('min-w-0 [overflow-wrap:anywhere]', layout !== 'stack' && 'max-w-full')}>
                <span className="block">{o.label}</span>
                {o.sub ? <span className="mt-0.5 block text-[0.8125rem] font-semibold leading-snug text-ink-2">{o.sub}</span> : null}
              </span>
              {on ? <Tick corner={layout !== 'stack'} /> : null}
            </button>
          );
        })}
      </div>
      {other ? (
        <div data-other={otherActive ? 'active' : otherOpen ? 'open' : 'closed'}
          className={cx('rounded-[1.125rem] border-[3px] text-ink', otherActive ? 'border-primary bg-primary-soft' : 'border-dashed border-line-strong bg-surface',
            p.disabled && !otherActive && 'opacity-60')}>
          <button type="button" aria-expanded={otherOpen} aria-pressed={otherActive} aria-disabled={p.disabled || undefined}
            onClick={() => {
              if (p.disabled) return;
              focusOther.current = true;
              setOpened(true);
            }}
            className="flex min-h-[3rem] w-full items-center justify-between gap-3 rounded-[0.9375rem] px-4 py-2 text-left text-[1rem] font-bold leading-snug">
            <span className="flex min-w-0 items-center gap-2">
              <Pencil size={18} strokeWidth={2.4} aria-hidden="true" className="flex-none text-ink-2" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{otherLabel}</span>
            </span>
            {otherActive ? <Tick corner={false} /> : null}
          </button>
          {otherOpen ? (
            <div className="px-3 pb-3">
              <NoteField label={labels.otherField} value={otherText}
                onChange={(text) => {
                  setOpened(true); // also for an answer that arrived after mount
                  other.onChange(text);
                }} max={other.max ?? 40}
                placeholder={other.placeholder} disabled={p.disabled} focusOnMount={focusOther.current} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
