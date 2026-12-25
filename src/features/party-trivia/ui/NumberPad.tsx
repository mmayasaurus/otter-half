// The tide-breaker's keypad: up to seven digits, by thumb or by keyboard.
import { useEffect, useRef } from 'react';
import { Delete } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { GUESS_MAX } from '../config';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0'] as const;

export const typeDigit = (value: string, key: string): string => {
  if (key === 'del') return value.slice(0, -1);
  const next = value === '0' ? key : value + key;
  return Number(next) > GUESS_MAX ? value : next;
};

export function NumberPad({ value, onChange, unit, disabled }: { value: string; onChange: (value: string) => void; unit?: string; disabled?: boolean }) {
  const latest = useRef({ value, onChange, disabled });
  latest.current = { value, onChange, disabled };
  const press = (key: string): void => {
    const now = latest.current;
    if (now.disabled) return;
    haptics.tap();
    sfx.play('tap', { volume: 0.5 });
    now.onChange(typeDigit(now.value, key));
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="flex flex-col gap-3">
      <output aria-live="polite" aria-label={value ? `Your guess: ${value}${unit ? ` ${unit}` : ''}` : 'No guess yet'}
        className="flex min-h-16 flex-wrap items-baseline justify-center gap-x-2 rounded-card bg-surface-2 px-4 py-3">
        <span className={cx('nums font-display text-4xl font-semibold leading-none', value ? 'text-ink' : 'text-ink-3')}>
          {value ? Number(value).toLocaleString('en-GB') : '?'}
        </span>
        {unit ? <span className="text-base font-bold text-ink-2">{unit}</span> : null}
      </output>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Number keys">
        {KEYS.map((key) => (
          <button key={key} type="button" disabled={disabled || (key === 'del' && !value)} onClick={() => press(key)}
            aria-label={key === 'del' ? 'Delete the last digit' : key}
            className={cx('nums flex min-h-12 items-center justify-center rounded-control bg-surface font-display text-xl font-semibold text-ink shadow-card active:translate-y-px disabled:opacity-50',
              key === '0' && 'col-span-2')}>
            {key === 'del' ? <Delete size={22} aria-hidden="true" /> : key}
          </button>
        ))}
      </div>
    </div>
  );
}
