import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { TRAIT_MAX } from '../growth';

/** 0 to 4. `was` marks points that are placed and not saved yet. */
export function TraitPips({ value, was }: { value: number; was?: number }): JSX.Element {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {Array.from({ length: TRAIT_MAX }, (_, i) => (
        <span
          key={i}
          className={cx(
            'block size-3.5 rounded-full border-2 transition-[background-color,border-color,scale] duration-200',
            i >= value ? 'border-line-strong bg-transparent' : was !== undefined && i >= was ? 'scale-115 border-accent bg-accent' : 'border-primary bg-primary',
          )}
        />
      ))}
    </span>
  );
}
