// The choice controls behind AnswerInput. Native radios and checkboxes, so keys and screen readers just work.
import { useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';

export function Options({ label, options, picked, multiple, disabled, tiles, onPick }: {
  label: string; options: readonly string[]; picked: readonly number[]; multiple?: boolean; disabled?: boolean;
  tiles?: boolean; onPick(index: number): void;
}): ReactElement {
  const name = useId();
  const tilt = tiles && picked.length === 1 ? (picked[0] === 0 ? 'left' : 'right') : undefined;
  return (
    <div role={multiple ? 'group' : 'radiogroup'} aria-label={label} className={tiles ? 'pk-tiles' : 'flex flex-col gap-2.5'} data-tilt={tilt}>
      {options.map((option, i) => {
        const on = picked.includes(i);
        return (
          <label key={i} className={cx('pk-option', tiles && 'pk-option--tile')} data-on={on} data-disabled={disabled ? 'true' : undefined}>
            <input
              type={multiple ? 'checkbox' : 'radio'} name={multiple ? undefined : name} className="pk-hidden-input" checked={on} disabled={disabled}
              onChange={() => {
                sfx.play('tap');
                haptics.tap();
                onPick(i);
              }}
            />
            <Mark on={on} square={multiple} />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option}</span>
          </label>
        );
      })}
    </div>
  );
}

export function Mark({ on, square }: { on: boolean; square?: boolean }): ReactElement {
  return <span className="pk-mark" data-on={on} data-square={square ? 'true' : undefined} aria-hidden="true">{on && <Check size={15} strokeWidth={3.4} />}</span>;
}

export function Quiet({ children }: { children: ReactNode }): ReactElement {
  return <p className="text-sm font-semibold text-ink-2" role="status">{children}</p>;
}
