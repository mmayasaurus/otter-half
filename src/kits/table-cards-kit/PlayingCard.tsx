// One card: face or back, its states, its spoken name and its flip.
import { memo, useEffect, useRef, useState, type CSSProperties, type JSX, type RefObject } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { animate } from './animate';
import { KitStyles } from './KitStyles';
import { backId } from './art/backs';
import { CardFace } from './art/faces';
import { heightOf, widthOf } from './geometry';
import { useCardStyle } from './style';
import { TEXT, cardName } from './text';
import { HIDDEN, type CardId, type CardSize } from './types';

export interface PlayingCardProps {
  /** HIDDEN draws the back. */
  id: CardId;
  /** 'sm' 40, 'md' 62 (default), 'lg' 84, or a width in px (height = 1.4 x). */
  size?: CardSize | number;
  /** Lifted 18 px with a ring. */
  selected?: boolean;
  /** Not playable right now. */
  dimmed?: boolean;
  /** Pulsing ring: a suggested or legal target. */
  glow?: boolean;
  /** Renders a <button>; without it the card is an image. */
  onTap?(): void;
  /** Draw the back even though the id is known. */
  faceDown?: boolean;
  /** Default true: animate when the card turns over. */
  flip?: boolean;
  /** Small corner badge with a text alternative. */
  mark?: 'new' | 'pair';
  /** Override the member's card back (previews). */
  back?: string;
  /** Replaces the default accessible name. */
  label?: string;
  /** Data attributes for the animator. */
  anchor?: { zone?: string; slot?: number };
}

const FLIP_MS = 280;
const CROSS_FADE_MS = 120;

interface Turn {
  id: CardId;
  down: boolean;
  body: RefObject<HTMLSpanElement | null>;
  className: string;
  style: CSSProperties | undefined;
}

/** Which side to draw while a card turns over, and how it moves. */
function useTurn(id: CardId, down: boolean, flip: boolean, flipMs: number): Turn {
  const reduced = useReducedMotion();
  const body = useRef<HTMLSpanElement | null>(null);
  const [side, setSide] = useState({ id, down });
  const [arriving, setArriving] = useState(false);
  const turning = flip && side.down !== down;
  const half = (reduced ? CROSS_FADE_MS : flipMs) / 2;

  // Same side up (or no flip wanted): follow the props at once.
  if (!turning && (side.id !== id || side.down !== down)) setSide({ id, down });

  useEffect(() => {
    if (!turning) return;
    const t = setTimeout(() => {
      setSide({ id, down });
      setArriving(true);
    }, half);
    return () => clearTimeout(t);
  }, [turning, id, down, half]);

  useEffect(() => {
    if (!arriving) return;
    const t = setTimeout(() => setArriving(false), half);
    return () => clearTimeout(t);
  }, [arriving, half]);

  // The app switches CSS animations off under reduced motion, so the gentle cross-fade is asked for directly.
  const fade = !reduced ? null : turning ? 'out' : arriving ? 'in' : null;
  useEffect(() => {
    if (!fade) return;
    const animation = animate(body.current, { opacity: fade === 'out' ? [1, 0] : [0, 1] }, { duration: half, fill: 'both' });
    return () => animation?.cancel();
  }, [fade, half]);

  const className = reduced ? '' : turning ? 'tck-out' : arriving ? 'tck-in' : '';
  const style = className ? ({ '--tck-half': `${half}ms` } as CSSProperties) : undefined;
  return { ...(turning ? side : { id, down }), body, className, style };
}

function Mark({ kind, left, strip }: { kind: 'new' | 'pair'; left: boolean; strip: number | undefined }) {
  if (kind === 'new' && strip !== undefined) {
    // In a fan only one strip of the card shows, so the dot sits on the edge above that strip.
    return <span className="absolute -top-1.5 size-2.5 rounded-pill bg-accent ring-2 ring-surface" style={{ [left ? 'right' : 'left']: strip / 2 - 5 }} />;
  }
  if (kind === 'new') return <span className={cx('absolute top-1 size-2.5 rounded-pill bg-accent ring-2 ring-surface', left ? 'left-1' : 'right-1')} />;
  return (
    <span className={cx('absolute -top-1.5 grid size-5 place-items-center rounded-pill bg-primary text-primary-ink ring-2 ring-surface', left ? '-left-1.5' : '-right-1.5')}>
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true" focusable="false">
        <path d="M10 14a4.2 4.2 0 0 0 6.2.4l2.6-2.6a4.2 4.2 0 0 0-6-6l-1.2 1.2M14 10a4.2 4.2 0 0 0-6.2-.4l-2.6 2.6a4.2 4.2 0 0 0 6 6l1.2-1.2" />
      </svg>
    </span>
  );
}

interface CardViewProps extends PlayingCardProps {
  flipMs?: number;
  /** Washes the card out (0..1) while it stays opaque. */
  fade?: number;
  /** Hidden from screen readers: a parent already names it. */
  quiet?: boolean;
  tabIndex?: number;
  className?: string;
  /** Width of the visible strip in a fan: where the 'new' dot goes. */
  markStrip?: number;
}

/** The card as every kit component draws it. */
export const CardView = memo(function CardView(p: CardViewProps): JSX.Element {
  const style = useCardStyle();
  const w = widthOf(p.size);
  const down = p.id === HIDDEN || p.faceDown === true;
  const turn = useTurn(p.id, down, p.flip !== false, p.flipMs ?? FLIP_MS);
  const wash = p.dimmed ? 0.55 : (p.fade ?? 0);
  const name =
    p.label ??
    (down ? cardName(HIDDEN) : cardName(p.id)) +
      (p.mark === 'new' ? `, ${TEXT.justDrawn}` : p.mark === 'pair' ? `, ${TEXT.paired}` : '') +
      (p.selected ? TEXT.lifted : '') +
      (p.dimmed ? TEXT.notPlayable : '');

  const attributes = {
    className: cx('tck-card', p.className),
    style: { width: w, height: heightOf(w), borderRadius: w * 0.09 },
    'data-selected': p.selected ? '' : undefined,
    'data-tc-card': p.id === HIDDEN ? undefined : p.id,
    'data-tc-zone': p.anchor?.zone,
    'data-tc-slot': p.anchor?.slot,
  };
  const content = (
    <>
      <KitStyles />
      <span ref={turn.body} className={cx('tck-body', turn.className)} style={turn.style}>
        <span className="tck-paper">
          {turn.down ? (
            <span className="tck-back" data-back={backId(p.back ?? style.back)} />
          ) : (
            <CardFace id={turn.id} width={w} largeIndex={style.largeIndex} leftHanded={style.leftHanded} fourColour={style.fourColour} />
          )}
          {/* A wash in the page colour reads as 45 % opacity without showing the cards underneath. */}
          {wash > 0 && <span className="absolute inset-0 bg-bg" style={{ opacity: wash }} />}
        </span>
        {p.selected && <span className="tck-ring ring-2 ring-primary ring-inset" />}
        {p.glow && <span className="tck-ring tck-glow ring-2 ring-accent ring-inset" />}
        {p.mark && <Mark kind={p.mark} left={style.leftHanded} strip={p.markStrip} />}
      </span>
    </>
  );

  if (p.onTap) {
    return (
      <button type="button" aria-label={name} tabIndex={p.tabIndex} onClick={p.onTap} {...attributes}>
        {content}
      </button>
    );
  }
  return (
    <span {...(p.quiet ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name })} {...attributes}>
      {content}
    </span>
  );
});

export function PlayingCard(p: PlayingCardProps): JSX.Element {
  return <CardView {...p} />;
}
