// Twenty-four plain words in four groups, up to three at a time. Lives in the calm zone, so it is quiet.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { FEELING_GROUPS } from '../content';

export function FeelingWords({ value, onChange }: { value: readonly string[]; onChange?(next: string[]): void }): ReactElement {
  const tap = (word: string): void => {
    if (value.includes(word)) onChange?.(value.filter((w) => w !== word));
    else if (value.length < 3) onChange?.([...value, word]);
  };
  return (
    <div className="flex flex-col gap-1">
      {FEELING_GROUPS.map((g) => (
        <div key={g.label} role="group" aria-label={g.label} className="flex flex-wrap items-center gap-x-1.5">
          <span className="w-16 flex-none text-sm text-ink-2" aria-hidden="true">{g.label}</span>
          {g.words.map((word) => {
            const on = value.includes(word);
            if (!onChange) return <span key={word} className="px-1.5 py-1 text-ink">{word}</span>;
            return (
              <button key={word} type="button" aria-pressed={on} disabled={!on && value.length >= 3} onClick={() => tap(word)} className="group inline-flex min-h-11 items-center disabled:opacity-50">
                <span className={cx('inline-flex min-h-9 items-center rounded-pill border-2 px-3 text-sm font-bold', on ? 'border-ink bg-surface-2 text-ink' : 'border-line bg-surface text-ink-2')}>{word}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** "hurt, tired and unheard", with their own words after. */
export function sayFeeling(feel: { words: readonly string[]; text?: string } | undefined): string {
  if (!feel) return '';
  const { words, text } = feel;
  const list = words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  return [list, text?.trim()].filter(Boolean).join('. ');
}
