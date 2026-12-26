// Choosing what a pawn becomes (spec 3.4): a strip while the move is only a proposal, a picker when a tap would commit.
import { useRef, type KeyboardEvent, type ReactElement, type RefObject } from 'react';
import { Button, Dialog, cx } from '@/core/ui';
import { ChessPiece } from '@/kits/table-board-kit';
import type { Tone } from '@/kits/table-board-kit';
import { PROMO_LABELS } from './content';
import type { Promo } from './engine';
import { kindOf } from './pieces';

const CHOICES: readonly Promo[] = ['q', 'r', 'b', 'n'];
const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** One of four, as a radio group: arrows move the choice, the chosen one is the only tab stop. */
export function PromotionStrip({ value, tone, onChange }: { value: Promo; tone: Tone; onChange(p: Promo): void }): ReactElement {
  const row = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent): void => {
    const by = STEP[e.key];
    if (!by) return;
    e.preventDefault();
    const next = CHOICES[(CHOICES.indexOf(value) + by + CHOICES.length) % CHOICES.length]!;
    onChange(next);
    row.current?.querySelector<HTMLElement>(`[data-promo="${next}"]`)?.focus();
  };
  return (
    <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
      <span id="chess-becomes" className="text-sm font-semibold text-ink-2">Becomes</span>
      <div ref={row} role="radiogroup" aria-labelledby="chess-becomes" className="flex gap-1" onKeyDown={onKeyDown}>
        {CHOICES.map((p) => (
          <button
            key={p} type="button" role="radio" aria-checked={p === value} aria-label={PROMO_LABELS[p]} tabIndex={p === value ? 0 : -1} data-promo={p}
            onClick={() => p !== value && onChange(p)}
            className={cx(
              'flex size-11 items-center justify-center rounded-control border-2 transition-colors',
              p === value ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
            )}
          >
            <ChessPiece kind={kindOf(p)} tone={tone} size={34} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function PromotionPicker({ open, tone, onPick, onClose }: { open: boolean; tone: Tone; onPick(p: Promo): void; onClose(): void }): ReactElement {
  const queen = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open} onClose={onClose} title="Your pawn made it" body="What does it become?" initialFocus={queen as RefObject<HTMLButtonElement>}
      actions={<Button variant="ghost" block onClick={onClose}>Not yet</Button>}
    >
      <div className="flex justify-center gap-2">
        {CHOICES.map((p) => (
          <button
            key={p} ref={p === 'q' ? queen : undefined} type="button" data-promo={p} onClick={() => onPick(p)}
            className="flex w-16 flex-col items-center gap-0.5 rounded-control border-2 border-line bg-surface-2 pt-1 pb-1.5 text-xs font-semibold transition-transform active:scale-95"
          >
            <ChessPiece kind={kindOf(p)} tone={tone} size={48} />
            {PROMO_LABELS[p]}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
