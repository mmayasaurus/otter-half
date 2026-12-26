// One to five otters: the choice (spec 3.5, 9) and the finished row.
import { useRef, type KeyboardEvent, type ReactElement } from 'react';
import { haptics, semitones, sfx } from '@/core/fx';
import { OtterAvatar, cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { OTTERS, OTTER_WORD, ottersInWords } from '../copy';
import type { Otters } from '../types';

const ALL: readonly Otters[] = [1, 2, 3, 4, 5];
const STEPS = [0, 2, 4, 7, 9];

/** Each otter that pops up sings one step higher than the one before. */
export function singOtters(from: number, to: number, volume = 0.5): void {
  for (let n = from; n < to; n++) sfx.tone(392 * semitones(STEPS[n] ?? 0), 0.16, { type: 'triangle', volume: volume * 0.5, delay: (n - from) * 0.06 });
}

const pose = (n: number, count: number): string => (count === 5 && n === 4 ? 'sh-join-l' : count === 5 && n === 5 ? 'sh-join-r' : count === 1 && n === 1 ? 'sh-swim' : 'sh-pop');

export function OtterScale({ value, onChange, who }: { value: Otters | null; onChange(v: Otters): void; who: Pick<Member, 'otter'> }): ReactElement {
  const row = useRef<HTMLDivElement>(null);
  const before = useRef(0);
  const choose = (n: Otters): void => {
    if (n === value) return;
    singOtters(n > (value ?? 0) ? (value ?? 0) : n - 1, n);
    haptics.light();
    before.current = value ?? 0;
    onChange(n);
  };
  const keys = (e: KeyboardEvent): void => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const to = e.key === 'Home' ? 1 : e.key === 'End' ? 5 : step ? (((value ?? (step > 0 ? 0 : 6)) - 1 + step + 5) % 5) + 1 : null;
    if (to === null) return;
    e.preventDefault();
    choose(to as Otters);
    row.current?.querySelectorAll<HTMLButtonElement>('[role=radio]')[to - 1]?.focus();
  };
  return (
    <div>
      <p id="sh-scale" className="text-center font-display text-lg font-semibold text-ink">How many otters?</p>
      <div ref={row} role="radiogroup" aria-labelledby="sh-scale" className="mt-2 flex justify-center" onKeyDown={keys}>
        {ALL.map((n) => {
          const on = value !== null && n <= value;
          return (
            <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${OTTER_WORD[n]} ${n === 1 ? 'otter' : 'otters'}: ${OTTERS[n].toLowerCase()}`}
              tabIndex={value === n || (value === null && n === 1) ? 0 : -1} data-otters={n}
              className="flex min-h-16 min-w-11 flex-1 max-w-20 items-center justify-center rounded-control active:scale-95 motion-reduce:active:scale-100" onClick={() => choose(n)}>
              <span key={on ? `on${value === 5 || value === 1 ? value : ''}` : 'off'} style={{ '--n': Math.max(0, n - 1 - before.current) } as Record<string, number>}
                className={cx('block transition-[filter,opacity,scale] duration-200', on ? pose(n, value ?? 0) : 'scale-90 opacity-35 grayscale')}>
                <OtterAvatar look={who.otter} size={54} animated={false} mood={value === null || value < 3 ? 'calm' : value === 5 ? 'love' : 'happy'} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 min-h-7 text-center font-bold text-tone" aria-live="polite">{value ? OTTERS[value] : <span className="font-semibold text-ink-2">Tap one. Tap another to change it.</span>}</p>
    </div>
  );
}

/** A count held up by its owner. The number and the name are printed, so the row is never the only way to know. */
export function OtterRow({ who, name, count, bump, sing }: { who: Pick<Member, 'otter' | 'color'>; name: string; count: Otters; bump?: 'l' | 'r'; sing?: boolean }): ReactElement {
  return (
    <div className={cx('flex flex-wrap items-center gap-x-3 gap-y-1', bump && `sh-bump-${bump}`)}>
      <p className="flex min-w-24 flex-1 items-center gap-2 font-bold text-ink"><span className="size-2.5 shrink-0 rounded-pill" style={{ background: who.color }} /><span className="min-w-0 break-words">{name}</span></p>
      <div className="flex" aria-hidden="true">
        {ALL.map((n) => (
          <span key={n} style={{ '--n': n * (sing ? 1.7 : 1) } as Record<string, number>} className={cx('-ml-1 block', n <= count ? 'sh-pop' : 'scale-90 opacity-20 grayscale')}>
            <OtterAvatar look={who.otter} size={36} animated={false} mood={count >= 4 ? 'happy' : 'calm'} />
          </span>
        ))}
      </div>
      <span className="nums w-6 text-right font-display text-xl font-bold text-ink"><span aria-hidden="true">{count}</span><span className="sr-only">{ottersInWords(count)}</span></span>
    </div>
  );
}
