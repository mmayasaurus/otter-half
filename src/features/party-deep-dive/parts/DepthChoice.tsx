import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { haptics, semitones, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { DepthBadge } from '@/kits/party-stage-kit';
import type { Cap, Length } from '../logic/plan';

const LINES: Record<Cap, string> = { 2: 'Stories and small memories.', 3: 'Feelings, hopes, what matters.', 4: 'The deep end.' };
const NAMES: Record<Cap, string> = { 2: 'Wade', 3: 'Swim', 4: 'Dive' };
const TINTS: Record<Cap, string> = { 2: 'bg-primary-soft', 3: 'bg-play-soft', 4: 'bg-primary/20' };

/** "How deep are you up for?": three large cards, a private answer. */
export function DepthChoice({ value, onChange, length }: { value: Cap | null; onChange: (d: Cap) => void; length: Length }) {
  const options: Cap[] = length === 2 ? [2, 3] : [2, 3, 4];
  const box = useRef<HTMLDivElement>(null);
  const choose = (d: Cap): void => {
    if (d === value) return;
    haptics.tap();
    sfx.tone(392 * semitones(-3 * (d - 2)), 0.09, { volume: 0.5 });
    onChange(d);
  };
  const onKey = (e: KeyboardEvent): void => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const at = value === null ? (step > 0 ? -1 : 0) : options.indexOf(value);
    const next = options[(at + step + options.length) % options.length]!;
    choose(next);
    box.current?.querySelector<HTMLElement>(`[data-choice="${next}"]`)?.focus();
  };
  return (
    <div>
      <h3 id="dd-how-deep" className="mb-2 text-lg">How deep are you up for?</h3>
      <div ref={box} role="radiogroup" aria-labelledby="dd-how-deep" onKeyDown={onKey} className="flex flex-col gap-2">
        {options.map((d) => {
          const on = value === d;
          return (
            <button key={d} type="button" role="radio" aria-checked={on} aria-label={`${NAMES[d]}. ${LINES[d]}`} data-choice={d}
              tabIndex={on || (value === null && d === options[0]) ? 0 : -1} onClick={() => choose(d)}
              className={cx('flex min-h-16 w-full items-center gap-3 rounded-card border-2 px-4 py-3 text-left transition-colors', TINTS[d],
                on ? 'border-primary' : 'border-transparent')}>
              <span className="min-w-0 flex-1">
                <span className="mb-1 block"><DepthBadge depth={d} /></span>
                <span className="block font-semibold leading-snug text-ink">{LINES[d]}</span>
                {d === 4 && length === 3 ? <span className="mt-0.5 block text-sm text-ink-2">Three cards reach Swim at most.</span> : null}
              </span>
              <span aria-hidden="true" className={cx('grid size-7 flex-none place-items-center rounded-full border-2',
                on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface')}>
                {on ? <Check size={16} strokeWidth={3.5} /> : null}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm leading-snug text-ink-2">
        Only you see this. You'll go as far as the gentler of your two answers, and the app never says whose it was.
      </p>
    </div>
  );
}
