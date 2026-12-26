// Ten small gestures, four words each. Plain radio groups, so the keyboard and a screen reader need nothing special.
import { useId } from 'react';
import { haptics } from '@/core/fx';
import { TextField, cx } from '@/core/ui';
import type { Gesture, Rating } from '../types';
import { OTHER_MAX } from '../logic/input';

const WORDS: readonly [Rating, string][] = [[0, 'Not for me'], [1, 'Nice'], [2, 'Lovely'], [3, 'Melts me']];

export function RateGrid(p: {
  gestures: readonly Gesture[]; value: Record<string, Rating>; onChange: (r: Record<string, Rating>) => void; own: string; onOwn: (text: string) => void;
}) {
  const base = useId();
  const set = (id: string, r: Rating | null): void => {
    haptics.tap();
    const next = { ...p.value };
    if (r === null) delete next[id]; else next[id] = r;
    p.onChange(next);
  };
  return (
    <div className="flex flex-col gap-3">
      {p.gestures.map((g) => (
        <fieldset key={g.id} role="radiogroup" aria-label={g.text} className="m-0 min-w-0 rounded-card border-2 border-line bg-surface p-3 shadow-card">
          <div className="mb-2 flex min-h-6 items-start justify-between gap-2">
            <p className="min-w-0 text-[1rem] font-bold leading-snug text-ink [overflow-wrap:anywhere]">{g.text}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-4">
            {WORDS.map(([r, word]) => {
              const on = p.value[g.id] === r;
              return (
                <label key={r} className={cx('relative flex min-h-11 cursor-pointer items-center justify-center rounded-[0.875rem] border-2 px-2 py-1.5 text-center text-[0.9375rem] font-bold leading-tight text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
                  on ? 'border-primary bg-primary-soft' : 'border-line bg-surface-2')}>
                  <input type="radio" name={`${base}-${g.id}`} checked={on} className="psk-sr-only"
                    onChange={() => set(g.id, r)} onClick={() => { if (on) set(g.id, null); }} />
                  {word}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      <TextField label="Something that isn't here?" optional value={p.own} onChange={p.onOwn} maxLength={OTHER_MAX} />
    </div>
  );
}
