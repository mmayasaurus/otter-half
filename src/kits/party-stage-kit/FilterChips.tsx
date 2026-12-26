import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { useStageLabels } from './labels';
import { toggleFilter } from './logic';
import { cx } from './parts';
import type { FilterChipsProps } from './types';
import { useRadioGroup } from './useRadioGroup';

/** A wrapping row of toggle chips. Multi-select by default; `single` makes it a radio group you can clear. */
export function FilterChips<T extends string>(p: FilterChipsProps<T>): JSX.Element {
  const labels = useStageLabels();
  const known = p.options.map((o) => o.id);
  const value = p.value.filter((v) => known.includes(v));
  const radio = useRadioGroup(known, p.single ? value[0] : undefined);
  return (
    <div role={p.single ? 'radiogroup' : 'group'} aria-label={p.label ?? labels.filters} data-stage="FilterChips" className="flex flex-wrap gap-2">
      {p.options.map((o) => {
        const on = value.includes(o.id);
        const semantics = p.single ? radio(o.id) : { 'aria-pressed': on };
        return (
          <button key={o.id} type="button" {...semantics} data-on={on}
            onClick={() => p.onChange(toggleFilter(p.options, p.value, o.id, p.single))}
            className={cx(
              'inline-flex min-h-[2.75rem] min-w-[2.75rem] max-w-full items-center justify-center gap-1.5 rounded-pill border-2 px-4 py-1.5 text-[0.9375rem] font-bold leading-tight transition-colors',
              on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink-2',
            )}>
            {on ? <Check size={16} strokeWidth={3} aria-hidden="true" className="flex-none text-primary" /> : null}
            <span className="min-w-0 [overflow-wrap:anywhere]">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
