// The swapped letters by how often they occur: the frequency chart and the full-size way to pick one (spec 3.4).
import { useEffect, useRef } from 'react';
import { cx } from '@/core/ui';
import { t } from '../copy';

export interface LetterStripProps {
  letters: readonly { letter: string; count: number }[];
  guess: Readonly<Record<string, string>>;
  locked: ReadonlySet<string>;
  conflicts: ReadonlySet<string>;
  selected: string | null;
  onPick: (cipherLetter: string) => void;
}

export function LetterStrip({ letters, guess, locked, conflicts, selected, onPick }: LetterStripProps) {
  const row = useRef<HTMLDivElement>(null);
  const most = letters[0]?.count ?? 1;
  useEffect(() => {
    const box = row.current;
    const el = selected && box?.querySelector<HTMLElement>(`[data-k="${selected}"]`);
    if (box && el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [selected]);
  return (
    <div ref={row} role="group" aria-label={t('strip')} className="relative flex flex-none gap-1.5 overflow-x-auto px-3 py-1.5 scrollbar-none">
      {letters.map(({ letter, count }) => {
        const plain = guess[letter];
        const on = letter === selected;
        const clash = plain !== undefined && conflicts.has(plain);
        const name = letter.toUpperCase();
        return (
          <button
            key={letter} type="button" data-k={letter} aria-pressed={on} onClick={() => onPick(letter)}
            aria-label={`${name}, ${count} times${plain ? `, guessed as ${plain.toUpperCase()}` : ''}${locked.has(letter) ? ', settled' : ''}`}
            className={cx(
              'relative flex h-13 w-11 flex-none flex-col items-center justify-between rounded-control border-2 bg-surface px-1 pt-0.5 pb-1 text-ink',
              on ? 'border-ink' : clash ? 'border-dashed border-warn' : 'border-line-strong',
            )}
            style={on ? { background: 'var(--oh-select)', color: 'var(--oh-select-ink)' } : undefined}
          >
            <span className="flex items-baseline gap-1 leading-none">
              <span className="font-display text-lg leading-6 font-bold">{plain ? plain.toUpperCase() : '·'}</span>
            </span>
            <span className="nums text-xs leading-3 font-bold">{name} {count}</span>
            <span className="h-1 w-full rounded-full" aria-hidden="true"><span className="block h-full rounded-full bg-current opacity-60" style={{ width: `${Math.max(12, (count / most) * 100)}%` }} /></span>
            {locked.has(letter) && <span className="sq-dot" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
