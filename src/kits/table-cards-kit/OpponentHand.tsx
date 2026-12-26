// The other hand: backs and an honest count. It never receives a card id the viewer may not see.
import { useEffect, useState, type JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { CardView } from './PlayingCard';
import { CARD_WIDTH, heightOf } from './geometry';
import { StyleScope, useCardStyle } from './style';
import { TEXT } from './text';
import { useBoxWidth } from './useBoxWidth';
import { HIDDEN, type CardId } from './types';

const W = CARD_WIDTH.sm;
const H = heightOf(W);
const MAX_BACKS = 13;
const TURN_EVERY_MS = 60;

export interface OpponentHandProps {
  count: number;
  /** "Robin" gives "Robin's hand: 10 cards, face down". */
  name?: string;
  /** At a showdown: draw these faces instead of backs. */
  revealed?: CardId[];
  /** Gentle wobble of the middle back; carries no position. */
  thinking?: boolean;
  /** One-phone mode: turned 180 degrees. */
  rotated?: boolean;
  /** Default 'opp'. */
  zone?: string;
}

/** How many cards have been turned up so far: all at once on first mount, one after another later. */
function useReveal(total: number, reduced: boolean): number {
  const [turned, setTurned] = useState(total);
  useEffect(() => {
    if (turned > total) setTurned(total);
    if (turned >= total) return;
    const t = setTimeout(() => setTurned(reduced ? total : turned + 1), reduced ? 0 : TURN_EVERY_MS);
    return () => clearTimeout(t);
  }, [turned, total, reduced]);
  return Math.min(turned, total);
}

export function OpponentHand(p: OpponentHandProps): JSX.Element {
  const style = useCardStyle();
  const reduced = useReducedMotion();
  const [box, width] = useBoxWidth<HTMLDivElement>(336);
  const faces = p.revealed;
  const turned = useReveal(faces?.length ?? 0, reduced);
  const drawn = faces ? faces.length : Math.min(MAX_BACKS, Math.max(0, p.count));
  const count = faces ? faces.length : p.count;
  const strip = drawn > 1 ? Math.min(faces ? 18 : 16, (width - W) / (drawn - 1)) : 0;
  const span = drawn > 0 ? W + strip * (drawn - 1) : W;
  const label = p.name ? TEXT.handOf(p.name) : TEXT.partnerHand;
  // One more back makes the centred row one strip wider, half of it on each side.
  const grows = drawn >= MAX_BACKS ? 0 : (strip || 16) / 2;
  const middle = Math.floor((drawn - 1) / 2);
  const name = count === 0 ? TEXT.opponentEmpty(label) : faces ? TEXT.opponentShown(label, faces) : TEXT.opponentHidden(label, count);

  return (
    <StyleScope style={style}>
      <div
        ref={box}
        role="img"
        aria-label={p.thinking && !faces ? `${name}, ${TEXT.thinking}` : name}
        data-tc-zone={p.zone ?? 'opp'}
        data-tc-spread="16"
        data-tc-turned={p.rotated ? '' : undefined}
        className={cx('isolate flex w-full justify-center px-3 py-1', p.rotated && 'rotate-180')}
      >
        <div className="relative" style={{ width: span, height: H }} aria-hidden="true">
          {Array.from({ length: drawn }, (_, i) => (
            <div key={i} className="absolute top-0 transition-[left] duration-200" style={{ left: i * strip, zIndex: style.leftHanded && faces ? drawn - i : i }}>
              <div className={cx(p.thinking && !faces && !reduced && i === middle && 'tck-think')}>
                <CardView quiet id={faces && i < turned ? faces[i]! : HIDDEN} size="sm" anchor={{ slot: i }} />
              </div>
            </div>
          ))}
          {drawn === 0 && <span className="absolute inset-0 grid place-items-center justify-center whitespace-nowrap text-sm font-bold text-ink-2">{TEXT.noCards}</span>}
          {drawn > 0 && (
            <span className="nums absolute -bottom-1 -right-4 grid h-6 min-w-6 place-items-center rounded-pill bg-surface px-1.5 text-sm font-extrabold text-ink shadow-card ring-1 ring-line" style={{ zIndex: 60 }}>
              {count}
            </span>
          )}
          {p.thinking && !faces && reduced && drawn > 0 && (
            <span className="absolute -top-1.5 left-1/2 size-2.5 -translate-x-1/2 rounded-pill bg-accent ring-2 ring-surface" style={{ zIndex: 60 }} />
          )}
          <span data-tc-land="" className="pointer-events-none absolute top-0" style={{ left: drawn > 0 ? span - W + grows : 0, width: W, height: H }} />
        </div>
      </div>
    </StyleScope>
  );
}
