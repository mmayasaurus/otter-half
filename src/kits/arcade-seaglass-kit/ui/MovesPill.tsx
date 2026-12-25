import type { ReactElement } from 'react';
import { movesText } from '../content';

/** '12 swaps', '3 swaps left', 'last swap made'. `label` replaces the wording, not the warm look near the end. */
export function MovesPill({ movesLeft, label }: { movesLeft: number; label?: string }): ReactElement {
  const few = movesLeft <= 3;
  return (
    <span
      data-testid="sg-moves"
      className={`inline-flex items-center rounded-pill px-3 py-1.5 font-display text-base font-bold tabular-nums shadow-card ${few ? 'bg-warn-soft text-ink ring-2 ring-warn' : 'bg-surface text-ink'}`}
    >
      {label ?? movesText(movesLeft)}
    </span>
  );
}
