import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { SATCHEL_ITEMS, availableSatchelItems } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import { satchelItemOf } from '../data/places';

/** One thing or nothing. The words under the grid belong to the chosen tile, so nothing hides behind a long press. */
export function SatchelGrid({ value, onChange, tides, labelledBy }: {
  value: string | null; onChange: (id: string | null) => void; tides: number; labelledBy: string;
}): ReactNode {
  const open = new Set(availableSatchelItems(tides).map((i) => i.id));
  const tiles = [{ id: null, name: COPY.justPaws, icon: '🐾', from: 0 }, ...SATCHEL_ITEMS.map((i) => ({ id: i.id, name: i.name, icon: i.icon, from: i.fromCoupleTides }))];
  const usable = tiles.filter((t) => t.id === null || open.has(t.id));
  const chosen = satchelItemOf(value ?? undefined);
  const pick = (id: string | null): void => { onChange(id); sfx.play('tap'); haptics.light(); };
  return (
    <div>
      <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-2">
        {tiles.map((t) => {
          const on = t.id === value;
          const locked = t.id !== null && !open.has(t.id);
          return (
            <button key={t.id ?? 'none'} type="button" role="radio" aria-checked={on} disabled={locked} tabIndex={on ? 0 : -1} data-satchel={t.id ?? 'none'}
              onClick={() => pick(t.id)}
              onKeyDown={(e) => {
                const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                if (!step) return;
                e.preventDefault();
                const i = usable.findIndex((u) => u.id === t.id);
                const next = usable[(i + step + usable.length) % usable.length];
                if (!next) return;
                pick(next.id);
                e.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-satchel="${next.id ?? 'none'}"]`)?.focus();
              }}
              className={cx(
                'flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-card border-2 px-1.5 py-2 text-center transition-transform duration-150 ease-squish focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tone',
                on ? 'border-tone bg-tone-soft' : locked ? 'border-dashed border-line bg-transparent' : 'border-transparent bg-surface shadow-card active:scale-95',
              )}>
              <span className={cx('text-2xl leading-none', locked && 'opacity-45 grayscale')} aria-hidden="true">{t.icon}</span>
              <span className={cx('text-xs leading-tight font-bold [overflow-wrap:anywhere]', locked ? 'text-ink-2' : 'text-ink')}>{t.name}</span>
              {locked && <span className="text-xs leading-tight text-ink-2">{fill(COPY.satchelLater, undefined, { n: t.from })}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-3 rounded-card bg-surface-2 px-3.5 py-2.5 text-sm text-ink" aria-live="polite">
        {chosen ? <>{chosen.blurb} <span className="text-ink-2">{chosen.steers}</span></> : COPY.justPawsBlurb}
      </p>
    </div>
  );
}
