// A stock or a discard pile: one button with a picture, a count and a word for what a tap does.
import { useEffect, useRef, useState, type JSX } from 'react';
import { cx } from '@/core/ui';
import { KitStyles } from './KitStyles';
import { CardView } from './PlayingCard';
import { backId } from './art/backs';
import { PawPrint } from './art/suits';
import { heightOf, indexMetrics, widthOf } from './geometry';
import { StyleScope, useCardStyle } from './style';
import { TEXT } from './text';
import { HIDDEN, type CardId } from './types';
import { zoneName } from './zones';

export interface PileProps {
  top?: CardId;
  count: number;
  label: string;
  /** A stock: draw the back whatever `top` is. */
  faceDown?: boolean;
  /** Show up to this many cards from `cards`, fanned. */
  fan?: number;
  onTap?(): void;
  glow?: boolean;
  /** The ids of the pile, or its last few; the last element is the top. Used by `fan`, and to show the card beneath while the top one is taken. */
  cards?: CardId[];
  /** Pill under the pile and part of the accessible name: "Draw", "Take". */
  action?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  /** Defaults to the label in kebab-case. */
  zone?: string;
}

/** True for half a second after a stock comes down to its last card. */
function useLastCardWobble(count: number, on: boolean): boolean {
  const before = useRef(count);
  const [wobble, setWobble] = useState(false);
  useEffect(() => {
    const dropped = on && count === 1 && before.current > 1;
    before.current = count;
    setWobble(dropped);
    if (!dropped) return;
    const t = setTimeout(() => setWobble(false), 520);
    return () => clearTimeout(t);
  }, [count, on]);
  return wobble;
}

const topIsLast = (cards: CardId[], top: CardId | undefined): boolean => cards.length > 1 && cards[cards.length - 1] === top;

export function Pile(p: PileProps): JSX.Element {
  const style = useCardStyle();
  const w = widthOf(p.size ?? 'md');
  const h = heightOf(w);
  const strip = Math.round(indexMetrics(w, style.largeIndex).column + w * 0.08); // the whole index shows
  const top = p.top ?? p.cards?.[p.cards.length - 1];
  const fanned = !p.faceDown && p.fan && p.cards && p.cards.length > 0 ? p.cards.slice(-p.fan) : null;
  const layers = p.faceDown ? (p.count >= 10 ? 2 : p.count >= 2 ? 1 : 0) : 0;
  const wobble = useLastCardWobble(p.count, p.faceDown === true);
  const spread = fanned ? (fanned.length - 1) * strip : 0;
  const second = p.cards && topIsLast(p.cards, top) ? p.cards[p.cards.length - 2] : undefined;
  const canTap = !!p.onTap && !p.disabled;
  const spokenTop = p.faceDown ? undefined : top;
  const radius = w * 0.09;
  // Someone on a keyboard has just tapped here and the pile is off for now. An element that goes away or is disabled drops
  // the focus to the top of the page, so this one stays, spoken as unavailable, until they move on.
  const [held, setHeld] = useState(false);

  const picture = (
    <>
      <KitStyles />
      <span className="relative block" style={{ width: w + spread, height: h }}>
        {/* The empty place also waits under the last card, for the moment that card is taken. */}
        {p.count <= 1 && (
          <span
            data-pile-under="empty"
            className={cx('absolute grid place-items-center border-2 border-dashed border-line-strong text-ink-3', p.count === 1 ? 'inset-px' : 'inset-0')}
            style={{ borderRadius: radius }}
          >
            <PawPrint size={w * 0.46} className="opacity-45" />
          </span>
        )}
        {p.count > 0 && (
          <>
            {Array.from({ length: layers }, (_, i) => (
              <span
                key={i}
                className="tck-paper"
                style={{ transform: `translate(${(layers - i) * 2.5}px, ${(layers - i) * 2.5}px)`, borderRadius: radius }}
              >
                <span className="tck-back" data-back={backId(style.back)} />
              </span>
            ))}
            {/* What comes to light when the top card is taken: the next card if it is known, else the paper of one. */}
            {p.count > 1 && (fanned?.length ?? 1) === 1 && (
              <span className="absolute inset-0" data-pile-under={p.faceDown ? 'back' : second !== undefined ? 'card' : 'paper'}>
                {p.faceDown || second !== undefined ? (
                  <CardView quiet key={second} id={p.faceDown ? HIDDEN : second!} size={w} />
                ) : (
                  <span className="tck-paper" style={{ borderRadius: radius }} />
                )}
              </span>
            )}
            {fanned ? (
              fanned.map((c, i) => (
                <span key={`${c}-${i}`} className="absolute top-0" style={{ left: style.leftHanded ? (fanned.length - 1 - i) * strip : i * strip }}>
                  <CardView quiet id={c} size={w} anchor={{ slot: i }} />
                </span>
              ))
            ) : (
              <span className={cx('absolute inset-0', wobble && 'tck-wobble')} data-tc-top={p.faceDown ? '' : undefined}>
                {/* A new top card is a new card, not the old one turning over. */}
                <CardView quiet key={p.faceDown ? 'stock' : (top ?? 'none')} id={p.faceDown ? HIDDEN : (top ?? HIDDEN)} size={w} />
              </span>
            )}
          </>
        )}
        {p.glow && <span className="tck-ring tck-glow -inset-[3px]! ring-[3px] ring-accent ring-inset" style={{ borderRadius: radius + 3 }} />}
        {p.count > 0 && (
          <span className="nums absolute -bottom-2 -right-2 grid h-6 min-w-6 place-items-center rounded-pill bg-surface px-1.5 text-sm font-extrabold text-ink shadow-card ring-1 ring-line">
            {p.count}
          </span>
        )}
        <span
          data-tc-land=""
          className="pointer-events-none absolute top-0"
          style={{ width: w, height: h, left: style.leftHanded ? 0 : spread }}
        />
      </span>
      <span className="mt-2.5 block text-sm font-bold leading-tight text-ink-2">{p.label}</span>
      {p.action && (
        <span className={cx('mt-1 block rounded-pill px-2.5 py-0.5 text-sm font-extrabold leading-tight', canTap ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-ink-2')}>
          {p.action}
        </span>
      )}
    </>
  );

  const shared = {
    'aria-label': TEXT.pileName(p.label, p.count, spokenTop, p.action),
    'data-tc-zone': p.zone ?? zoneName(p.label),
    className: 'isolate flex flex-none flex-col items-center rounded-control p-1 text-center',
    style: { minWidth: Math.max(62, w) + 8, minHeight: 95 },
  };
  return (
    <StyleScope style={style}>
      {p.onTap || held ? (
        <button
          type="button" onClick={canTap ? p.onTap : undefined} disabled={p.disabled && !held} aria-disabled={(held && !canTap) || undefined}
          onFocus={(ev) => setHeld(ev.currentTarget.matches(':focus-visible'))} onBlur={() => setHeld(false)}
          {...shared} className={cx(shared.className, canTap && 'cursor-pointer active:scale-[.97] transition-transform')}
        >
          {picture}
        </button>
      ) : (
        <div role="img" {...shared}>
          {picture}
        </div>
      )}
    </StyleScope>
  );
}
