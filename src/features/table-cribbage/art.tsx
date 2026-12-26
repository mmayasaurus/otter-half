// The few things drawn here and not in a kit: the shell around the count, the mark of each side, the crib.
import type { ReactElement, ReactNode } from 'react';
import { cx } from '@/core/ui';
import { HIDDEN, type Seat } from '@/kits/table-core-kit';
import { PlayingCard, type CardId } from '@/kits/table-cards-kit';
import './cribbage.css';

/** The same shapes as the pegs on the track: a round one for seat 0, a square one for seat 1. */
export function SeatMark({ seat, size = 12, className }: { seat: Seat; size?: number; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} aria-hidden="true" className={cx('shrink-0', className)}>
      {seat === 0 ? (
        <><circle cx="6" cy="6" r="5" className="fill-primary stroke-surface" strokeWidth="1.5" /><circle cx="6" cy="6" r="1.6" className="fill-primary-ink" /></>
      ) : (
        <><rect x="1" y="1" width="10" height="10" rx="3" className="fill-accent stroke-surface" strokeWidth="1.5" /><circle cx="6" cy="6" r="1.8" fill="none" className="stroke-accent-ink" strokeWidth="1.3" /></>
      )}
    </svg>
  );
}

const LOBES = 14;
/** A scallop shell seen from above. */
const SHELL = ((): string => {
  const at = (i: number): string => {
    const a = (i / LOBES) * Math.PI * 2 - Math.PI / 2;
    return `${(50 + 42 * Math.cos(a)).toFixed(2)} ${(50 + 42 * Math.sin(a)).toFixed(2)}`;
  };
  return `M${at(0)}${Array.from({ length: LOBES }, (_, i) => `A10 10 0 0 1 ${at(i + 1)}`).join('')}Z`;
})();

export function Well({ active, ready, flash, label, onPress, children }: {
  /** It is my turn: the shell opens up. */
  active: boolean;
  /** A tap does something good. */
  ready: boolean;
  /** 31: the pool empties. */
  flash: boolean;
  label: string;
  onPress?: () => void;
  children: ReactNode;
}): ReactElement {
  const body = (
    <>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
        <path d={SHELL} className={cx('transition-colors duration-200', ready ? 'fill-primary stroke-primary' : active ? 'fill-surface stroke-primary' : 'fill-surface stroke-line-strong')} strokeWidth="3" />
        {!ready && Array.from({ length: 7 }, (_, i) => (
          <line key={i} x1="50" y1="92" x2={14 + i * 12} y2={i === 3 ? 12 : 14 + Math.abs(i - 3) * 5} className="stroke-line" strokeWidth="1.2" opacity="0.55" />
        ))}
      </svg>
      {flash && <svg viewBox="0 0 100 100" className="crib-ebb absolute inset-0 size-full" aria-hidden="true"><path d={SHELL} fill="none" className="stroke-shell" strokeWidth="5" /></svg>}
      <span className={cx('relative flex flex-col items-center leading-none', ready ? 'text-primary-ink' : 'text-ink')}>{children}</span>
    </>
  );
  const shape = 'relative grid size-20 shrink-0 place-items-center rounded-pill';
  return onPress ? (
    <button type="button" aria-label={label} onClick={onPress} className={cx(shape, 'transition-transform active:scale-95')} data-well>{body}</button>
  ) : (
    <div role="img" aria-label={label} className={shape} data-well>{body}</div>
  );
}

const SPREAD = [{ x: 0, r: -5 }, { x: 9, r: 3 }, { x: 18, r: -2 }, { x: 27, r: 5 }];

/** The crib: up to four cards in a loose stack. */
export function CribStack({ cards, label }: { cards: CardId[]; label: string }): ReactElement {
  return (
    <div role="img" aria-label={label} data-tc-zone="crib" data-testid="crib" data-count={cards.length} className="relative h-14 w-[70px]">
      {cards.length === 0 && <span className="absolute inset-x-1.5 inset-y-0 rounded-control border-2 border-dashed border-line-strong" />}
      {cards.map((c, i) => (
        <span key={c === HIDDEN ? `back${i}` : c} aria-hidden="true" className="absolute top-0" style={{ left: SPREAD[i]!.x, transform: `rotate(${SPREAD[i]!.r}deg)` }}>
          <PlayingCard id={c} size="sm" />
        </span>
      ))}
      <span data-tc-land="" className="pointer-events-none absolute top-0 h-14 w-10" style={{ left: SPREAD[Math.min(3, cards.length)]!.x }} />
    </div>
  );
}
