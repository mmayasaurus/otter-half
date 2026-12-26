// The four suits as shapes, the badge that says what to follow, and the row in which an eight gets its suit.
import { useEffect, useRef, type ReactElement } from 'react';
import { cx } from '@/core/ui';
import { SUIT_DISPLAY, suitOf, type CardId, type Suit } from '@/kits/table-cards-kit';
import { SUIT_NAME, TEXT } from './content';
import { isEight } from './rules';

/** Drawn for this game, on a 24-unit square. */
const SHAPE: Record<Suit, string> = {
  spades: 'M12 2.2C10.3 6 3.6 9 3.6 14.1c0 2.7 2 4.5 4.3 4.5 1.3 0 2.4-.5 3.1-1.4-.1 2-.9 3.4-2.3 4.6h6.6c-1.4-1.2-2.2-2.6-2.3-4.6.7.9 1.8 1.4 3.1 1.4 2.3 0 4.3-1.8 4.3-4.5C20.4 9 13.7 6 12 2.2Z',
  hearts: 'M12 21.4C9.9 18 2.8 14.3 2.8 8.7c0-3 2.2-5.1 4.8-5.1 2 0 3.6 1.1 4.4 3 .8-1.9 2.4-3 4.4-3 2.6 0 4.8 2.1 4.8 5.1 0 5.6-7.1 9.3-9.2 12.7Z',
  clubs: 'M12 2.4a4.5 4.5 0 0 0-3.9 6.8 4.5 4.5 0 1 0 2.9 7.2c-.1 2.3-.9 4-2.3 5.4h6.6c-1.4-1.4-2.2-3.1-2.3-5.4a4.5 4.5 0 1 0 2.9-7.2A4.5 4.5 0 0 0 12 2.4Z',
  diamonds: 'M12 1.9c1.7 3.6 4.4 7.1 7.6 10.1-3.2 3-5.9 6.5-7.6 10.1-1.7-3.6-4.4-7.1-7.6-10.1 3.2-3 5.9-6.5 7.6-10.1Z',
};

export const suitTone = (suit: Suit): string => (suit === 'hearts' || suit === 'diamonds' ? 'text-accent' : 'text-ink');

export function SuitShape({ suit, size }: { suit: Suit; size: number }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" className={cx('shrink-0', suitTone(suit))}>
      <path d={SHAPE[suit]} fill="currentColor" stroke="currentColor" strokeWidth="0.8" strokeLinejoin="round" />
    </svg>
  );
}

/** What has to be followed. `by`: "you", a name, or null when the suit is simply the top card's. */
export function SuitBadge({ suit, by }: { suit: Suit; by: string | null }): ReactElement {
  return (
    <div role="img" aria-label={TEXT.badgeLabel(suit, by)} className="flex w-22 flex-col items-center text-center" data-testid="ce-badge" data-suit={suit} data-named={by !== null}>
      <span
        data-badge-disc
        className={cx(
          'grid place-items-center rounded-pill bg-surface shadow-card transition-[width,height] duration-200',
          by === null ? 'size-12 ring-1 ring-line' : 'size-14 ring-3 ring-shell',
        )}
      >
        <SuitShape suit={suit} size={by === null ? 28 : 32} />
      </span>
      <span className="mt-1.5 text-sm font-bold leading-tight">{SUIT_NAME[suit]}</span>
      {by !== null && <span className="max-w-full text-xs leading-tight break-words text-ink-2 line-clamp-2">{TEXT.badge(suit, by)}</span>}
    </div>
  );
}

export interface SuitPickerProps {
  /** The cards I would still hold. */
  rest: readonly CardId[];
  chosen: Suit | null;
  /** Point at the suit I hold most of. */
  hints: boolean;
  onPick(suit: Suit): void;
}

export function SuitPicker({ rest, chosen, hints, onPick }: SuitPickerProps): ReactElement {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  const held = (suit: Suit): number => rest.filter((c) => !isEight(c) && suitOf(c) === suit).length;
  const most = Math.max(...SUIT_DISPLAY.map(held));
  return (
    <div role="group" aria-label={TEXT.picker} className="ce-drop relative z-20 grid w-full max-w-md grid-cols-4 gap-2 px-4" data-testid="ce-picker">
      {SUIT_DISPLAY.map((suit, i) => {
        const n = held(suit);
        return (
          <button
            key={suit} ref={i === 0 ? first : undefined} type="button" onClick={() => onPick(suit)} aria-pressed={chosen === suit} aria-label={TEXT.suitButton(suit, n)}
            data-suit={suit} data-most={hints && most > 0 && n === most ? '' : undefined}
            className={cx(
              'flex h-14 min-w-0 flex-col items-center justify-center rounded-control border-2 transition-transform active:scale-95',
              chosen === suit ? 'border-primary bg-primary-soft' : hints && most > 0 && n === most ? 'border-shell bg-surface' : 'border-line bg-surface',
            )}
          >
            <SuitShape suit={suit} size={24} />
            <span className="nums mt-0.5 text-[11px] leading-none font-bold whitespace-nowrap">{SUIT_NAME[suit]} · {n}</span>
          </button>
        );
      })}
    </div>
  );
}
