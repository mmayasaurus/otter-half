// "How would it land?" Up to two care currents. A third tap is turned down softly.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { CARE_CURRENTS } from '@/kits/us-common-kit';
import type { Ask, CareCurrent } from '../types';
import { useFeel } from './Calm';

const IDS = Object.keys(CARE_CURRENTS) as CareCurrent[];

export function CurrentPicker({ value, onChange }: { value: CareCurrent[]; onChange(next: CareCurrent[]): void }): ReactElement {
  const feel = useFeel();
  const [full, setFull] = useState<{ id: CareCurrent; n: number } | null>(null);
  const tap = (id: CareCurrent): void => {
    if (value.includes(id)) onChange(value.filter((c) => c !== id));
    else if (value.length < 2) onChange([...value, id]);
    else return setFull((f) => ({ id, n: (f?.n ?? 0) + 1 }));
    feel.touch('tap');
    setFull(null);
  };
  return (
    <div>
      <div role="group" aria-label="What would help, up to two" className="flex flex-wrap gap-x-1.5">
        {IDS.map((id) => {
          const on = value.includes(id);
          return (
            <button key={full?.id === id ? `${id}${full.n}` : id} type="button" aria-pressed={on} onClick={() => tap(id)}
              className={cx('group inline-flex min-h-11 items-center', full?.id === id && 'rc-nudge')}>
              <span className={cx(
                'inline-flex min-h-9 items-center gap-1.5 rounded-pill border-2 px-3 text-sm font-bold transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none',
                on ? 'border-tone bg-tone-soft text-ink' : 'border-line bg-surface text-ink-2',
              )}>
                <span aria-hidden="true">{CARE_CURRENTS[id].emoji}</span>{CARE_CURRENTS[id].label}
              </span>
            </button>
          );
        })}
      </div>
      <p role="status" className="min-h-6 text-sm text-ink-2">{full ? "Two's plenty for one week" : ''}</p>
    </div>
  );
}

/** A wish as it is read back: the currents, then their own words. */
export function AskView({ ask, className }: { ask: Ask; className?: string }): ReactElement {
  return (
    <div className={className}>
      {ask.currents.length > 0 && (
        <p className="flex flex-wrap gap-1.5">
          {ask.currents.filter((c) => CARE_CURRENTS[c]).map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5 rounded-pill bg-tone-soft px-3 py-1 text-sm font-bold text-ink"><span aria-hidden="true">{CARE_CURRENTS[c].emoji}</span>{CARE_CURRENTS[c].label}</span>
          ))}
        </p>
      )}
      {ask.line && <p className={cx('break-words whitespace-pre-wrap text-ink', ask.currents.length > 0 && 'mt-1.5')}>{ask.line}</p>}
    </div>
  );
}
