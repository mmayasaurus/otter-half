// The one move nobody can take back. The first tap only arms it.
import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { TEXT } from '../content';
import { Cup } from './Cup';

export function LiftButton({ armed, onTap, big = false }: { armed: boolean; onTap(): void; big?: boolean }): ReactElement {
  return (
    <button
      type="button" onClick={onTap} data-lift={armed ? 'armed' : 'resting'}
      className={cx(
        'flex min-h-12 min-w-0 touch-manipulation items-center justify-center gap-1.5 rounded-control border-2 px-3 py-1 text-base leading-tight font-bold shadow-card transition-transform active:scale-[0.98]',
        armed ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong bg-surface text-ink', big ? 'px-6' : 'flex-[1.35]',
      )}
    >
      {!armed && <Cup size={26} />}
      {armed ? TEXT.sure : TEXT.lift}
      <span className="sr-only" role="status">{armed ? TEXT.sure : ''}</span>
    </button>
  );
}
