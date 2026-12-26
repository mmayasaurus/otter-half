import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { COPY, say } from './copy';

/** 44 by 44 at least, bottom right of whatever is playing. */
export function SkipButton({ onSkip, className }: { onSkip(): void; className?: string }): JSX.Element {
  return (
    <button
      type="button" className={cx('rpgu-press absolute right-0 bottom-0 z-10 grid min-h-11 min-w-11 place-items-center rounded-pill px-3 text-sm font-bold text-ink-2', className)}
      onClick={(e) => { e.stopPropagation(); onSkip(); }}
    >
      <span className="rounded-pill bg-surface px-2.5 py-1 shadow-card">{say(COPY.skip)}</span>
    </button>
  );
}
