// Mine, yours, ours: chips, dots and colours (spec 3.1, 4.1).
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/core/ui';
import { haptics } from '@/core/fx';
import { people, usePeople } from '../ctx';
import { colorFor, whoName, whoOptions } from '../whoRules';
import { COPY } from '../content/copy';
import { radioKeys } from './a11y';
import type { Who } from '../types';

/** A member's colour, or the blend of both for 'both'. */
export function whoColor(who: Who): string {
  const p = people();
  return p ? colorFor(who, p.me, p.partner) : 'currentColor';
}

/** A dot in the member's colour; for 'both', split down the middle: me on the left, my partner on the right. */
export function WhoDot({ who, size = 10, label = false }: { who: Who; size?: number; label?: boolean }): ReactElement {
  const { me, partner } = usePeople();
  const name = whoName(who, me, partner);
  const split = who === 'both' && partner != null;
  const background = split
    ? `linear-gradient(to right, ${me.color} 0 46%, var(--oh-surface) 46% 54%, ${partner.color} 54%)`
    : colorFor(who, me, partner);
  const dot = (
    <span
      className="inline-block shrink-0 rounded-pill ring-1 ring-ink/25"
      data-split={split ? 'true' : undefined}
      style={{ width: size, height: size, background }}
      role={label ? undefined : 'img'}
      aria-label={label ? undefined : name}
      aria-hidden={label ? 'true' : undefined}
    />
  );
  if (!label) return dot;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {dot}
      <span className="truncate">{name}</span>
    </span>
  );
}

export function WhoChips({ value, onChange, allowBoth = true, label = COPY.whoGroup, size = 'md' }: {
  value: Who;
  onChange(v: Who): void;
  allowBoth?: boolean;
  label?: string;
  size?: 'sm' | 'md';
}): ReactElement {
  const { me, partner } = usePeople();
  const options = whoOptions(me, partner, allowBoth);
  const focusable = options.includes(value) ? value : options[0];
  return (
    <div role="radiogroup" aria-label={label} className={cx('flex flex-wrap', size === 'sm' ? 'gap-x-1.5' : 'gap-2')} onKeyDown={radioKeys}>
      {options.map((who) => {
        const on = who === value;
        const color = colorFor(who, me, partner);
        return (
          <button
            key={who}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={who === focusable ? 0 : -1}
            // The visible pill is smaller than the target in the small size: 44 px tall either way.
            className="group inline-flex min-h-11 min-w-11 max-w-full items-center"
            onClick={() => {
              if (on) return;
              haptics.tap();
              onChange(who);
            }}
          >
            <span
              className={cx(
                'inline-flex w-full items-center justify-center gap-2 rounded-pill border-2 font-bold transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none',
                size === 'sm' ? 'min-h-8 px-2.5 text-[0.8125rem]' : 'min-h-11 px-4 text-sm',
                on ? 'text-ink' : 'border-line bg-surface text-ink-2',
              )}
              style={on ? { borderColor: color, background: `color-mix(in oklab, ${color} 18%, var(--oh-surface))` } : undefined}
            >
              {on ? <Check className="size-3.5 shrink-0" strokeWidth={3.2} aria-hidden="true" /> : null}
              <span aria-hidden="true" className="contents"><WhoDot who={who} size={size === 'sm' ? 10 : 12} /></span>
              <span className="truncate">{whoName(who, me, partner)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
