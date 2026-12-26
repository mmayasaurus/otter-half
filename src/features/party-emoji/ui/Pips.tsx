import { cx } from '@/core/ui';
import type { Tier } from '../logic/types';

/** What a phrase is worth: one to three shells and the number in words. */
export function Worth({ value, label }: { value: Tier; label?: string }) {
  return (
    <span className="inline-flex flex-none items-center gap-1.5 rounded-pill bg-shell-soft px-2.5 py-1 text-sm font-extrabold whitespace-nowrap text-ink">
      <span aria-hidden="true" className="text-xs tracking-tighter">{'🐚'.repeat(value)}</span>{label ?? `Worth ${value}`}
    </span>
  );
}

/** Three shells for three tries; a used one is an empty outline. */
export function Tries({ left, of }: { left: number; of: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-2 px-2.5 py-1 text-sm font-extrabold text-ink" data-testid="tries">
      <span aria-hidden="true" className="flex gap-1">
        {Array.from({ length: of }, (_, i) => <span key={i} className={cx('size-3 rounded-full border-2 border-ink-2', i < left && 'bg-ink-2')} />)}
      </span>
      <span>{left === 1 ? '1 try left' : `${left} tries left`}</span>
    </span>
  );
}
