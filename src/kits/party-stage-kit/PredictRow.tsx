import { useEffect } from 'react';
import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { haptics } from '@/core/fx';
import { SpyglassGlyph } from './glyphs';
import { cx, devWarnOnce } from './parts';
import type { PredictRowProps } from './types';
import { useRadioGroup } from './useRadioGroup';

/** A guess about your partner. The dashed panel and the spyglass keep it from ever looking like your own answer. */
export function PredictRow<T extends string>(p: PredictRowProps<T>): JSX.Element {
  const { options } = p;
  const count = options.length;
  useEffect(() => {
    if (count > 6) devWarnOnce(`<PredictRow> got ${count} options for "${p.label}". It is meant for up to 6; a longer list reads better as a ChoiceRow.`);
  }, [count, p.label]);
  const ids = options.map((o) => o.id);
  const radio = useRadioGroup(ids, p.value);
  return (
    <div data-stage="PredictRow" className="rounded-card border-2 border-dashed border-line-strong bg-surface-2 p-3">
      <div className="mb-2.5 flex items-center gap-2 text-[0.9375rem] font-bold text-ink">
        <SpyglassGlyph size={20} className="flex-none text-primary" />
        <span aria-hidden="true" className="min-w-0 [overflow-wrap:anywhere]">{p.label}</span>
      </div>
      <div role="radiogroup" aria-label={p.label} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = p.value === o.id;
          return (
            <button key={o.id} type="button" {...radio(o.id)} data-on={on}
              onClick={() => {
                if (on) return;
                p.onPick(o.id);
                haptics.tap();
              }}
              className={cx(
                'inline-flex min-h-[2.75rem] min-w-[2.75rem] max-w-full flex-auto items-center justify-center gap-1.5 rounded-pill border-2 px-4 py-1.5 text-center text-[0.9375rem] font-bold leading-tight',
                on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink',
              )}>
              {on ? <Check size={16} strokeWidth={3} aria-hidden="true" className="flex-none text-primary" /> : null}
              <span className="min-w-0 [overflow-wrap:anywhere]">{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
