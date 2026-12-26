// Three out of a handful, in order (or in no order, for a guess). Tap to give a place, tap again to take it back.
import { Check } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { toggleThree } from '../logic/input';

const PLACES = ['First', 'Second', 'Third'] as const;

/** A small shell with a place on it, or a tick where the order does not matter. */
export function PlaceShell({ n, pop }: { n?: number; pop?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <span aria-hidden="true" className={cx('relative inline-flex h-7 w-7 flex-none items-center justify-center', pop && !reduced && 'psk-scale-in')}>
      <svg viewBox="0 0 28 28" className="absolute inset-0 h-full w-full text-tone">
        <path d="M14 25C6 25 1.5 18.5 2.6 11.6 3.6 5.6 8.4 2.5 14 2.5s10.4 3.1 11.4 9.1C26.5 18.5 22 25 14 25Z" fill="currentColor" />
      </svg>
      <span className="nums relative text-[0.8125rem] font-extrabold leading-none text-tone-ink">{n ?? <Check size={14} strokeWidth={3.5} />}</span>
    </span>
  );
}

export function PickThree(p: { label: string; items: readonly { id: string; text: string }[]; value: readonly string[]; ordered: boolean; onChange: (top: string[]) => void }) {
  const full = p.value.length >= 3;
  return (
    <div role="group" aria-label={p.label} className="flex flex-col gap-2">
      {p.items.map((item) => {
        const place = p.value.indexOf(item.id);
        const on = place >= 0;
        const said = on ? (p.ordered ? PLACES[place] : 'Chosen') : 'Not chosen';
        return (
          <button key={item.id} type="button" aria-pressed={on} aria-disabled={(full && !on) || undefined} data-place={on ? place + 1 : undefined}
            onClick={() => { haptics.tap(); p.onChange(toggleThree(p.value, item.id)); }}
            className={cx('flex min-h-[3.25rem] w-full items-center gap-3 rounded-[1.125rem] border-[3px] px-4 py-2 text-left text-[1rem] font-bold leading-snug text-ink shadow-card',
              on ? 'border-primary bg-primary-soft' : 'border-line bg-surface', full && !on && 'opacity-60')}>
            {on ? <PlaceShell key={place} n={p.ordered ? place + 1 : undefined} pop /> : <span aria-hidden="true" className="h-7 w-7 flex-none rounded-full border-2 border-dashed border-line-strong" />}
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.text}</span>
            <span className="psk-sr-only">, {said}</span>
          </button>
        );
      })}
    </div>
  );
}
