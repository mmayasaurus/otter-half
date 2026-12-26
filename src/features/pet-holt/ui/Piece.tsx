// One owned thing in its place: a real button, gliding to wherever the documents say (spec 4.11, section 8).
import { memo, useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { ItemArt } from '@/kits/pet-goods-kit';
import type { PlacedPiece } from '../logic/pieces';
import { takeHop, takeLanding } from '../store/gestures';
import type { PieceDef, Zone } from '../types';
import type { Box } from './geometry';

export const Z: Readonly<Record<Zone, number>> = { wall: 10, shelf: 20, rack: 20, hang: 30, rug: 40, floor: 50, water: 80 };
export const Z_OTTER = 60;
const LOOP: Readonly<Record<Zone, string>> = {
  hang: 'holt-sway', floor: 'holt-breathe', wall: 'holt-twinkle', water: 'holt-bob', rug: '', shelf: 'holt-twinkle', rack: '',
};

const LANDING: Partial<Record<Zone, Keyframe[]>> = {
  wall: [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(2.5deg)' }, { transform: 'none' }],
  rug: [{ transform: 'scaleX(0.1)', transformOrigin: '0 50%' }, { transform: 'none', transformOrigin: '0 50%' }],
  hang: [{ transform: 'rotate(6deg)', transformOrigin: '50% 0' }, { transform: 'rotate(-3deg)', transformOrigin: '50% 0' }, { transform: 'none', transformOrigin: '50% 0' }],
};
const SQUASH: Keyframe[] = [
  { transform: 'translateY(-6px)', transformOrigin: '50% 100%' }, { transform: 'scale(1.04, 0.96)', transformOrigin: '50% 100%', offset: 0.6 },
  { transform: 'none', transformOrigin: '50% 100%' },
];
const POP: Keyframe[] = [{ transform: 'scale(0.8)', opacity: 0.3 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.7 }, { transform: 'none' }];
const TAP: Partial<Record<Zone, Keyframe[]>> = {
  hang: ['9deg', '-9deg', '6deg', '-4deg', '0deg'].map((r) => ({ transform: `rotate(${r})`, transformOrigin: '50% 0' })),
  water: [{ transform: 'none' }, { transform: 'translateY(-14%) rotate(4deg)' }, { transform: 'none' }],
};
const HOP: Keyframe[] = [{ transform: 'none' }, { transform: 'scale(1.06, 0.92)', offset: 0.25 }, { transform: 'translateY(-10%)', offset: 0.55 }, { transform: 'none' }];

export interface PieceProps {
  piece: PlacedPiece;
  box: Box;
  cell: number;
  label: string;
  still: boolean;
  edit?: boolean;
  hidden?: boolean;
  selected?: boolean;
  pulse?: boolean;
  /** the partner's colour while they are holding this piece */
  holder?: string | undefined;
  /** appeared while the room was on screen */
  fresh?: boolean;
  /** bumped on every tap, to play the tap animation */
  taps?: number;
  /** ms to wait before gliding, when a whole plan goes up */
  stagger?: number;
  onTap(id: string): void;
  onGrab?(id: string, event: PointerEvent<HTMLElement>): void;
}

export const Piece = memo(function Piece({
  piece, box, cell, label, still, edit, hidden, selected, pulse, holder, fresh, taps = 0, stagger = 0, onTap, onGrab,
}: PieceProps) {
  const root = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const { zone } = piece.def;
  const px = { x: box.x * cell, y: box.y * cell };
  const was = useRef<{ x: number; y: number; cell: number } | null>(null);

  useLayoutEffect(() => {
    const before = was.current;
    was.current = { ...px, cell };
    const mine = takeLanding(piece.id);
    const moved = before !== null && before.cell === cell && (before.x !== px.x || before.y !== px.y);
    const bumped = moved && takeHop(piece.id);
    if (still || typeof body.current?.animate !== 'function') return;
    if (mine) body.current.animate(LANDING[zone] ?? SQUASH, { duration: zone === 'rug' ? 180 : 220, easing: 'ease-out' });
    else if (!before && fresh) body.current.animate(POP, { duration: 260, easing: 'ease-out' });
    else if (moved) {
      if (bumped) body.current.animate(HOP, { duration: 320, easing: 'ease-out' });
      root.current?.animate(
        [{ transform: `translate3d(${before.x}px, ${before.y}px, 0)` }, { transform: `translate3d(${px.x}px, ${px.y}px, 0)` }],
        { duration: 250, delay: stagger + (bumped ? 200 : 0), easing: 'cubic-bezier(.3,.9,.4,1)', fill: 'backwards' },
      );
    }
  }, [px.x, px.y, cell]);

  useEffect(() => {
    if (!taps || typeof body.current?.animate !== 'function') return;
    if (still) body.current.animate([{ filter: 'brightness(1.25)' }, { filter: 'none' }], { duration: 150 });
    else body.current.animate(TAP[zone] ?? HOP, { duration: zone === 'hang' ? 1200 : 420, easing: 'ease-in-out' });
  }, [taps, still, zone]);

  const front = (zone === 'floor' ? 20 : 60) * (piece.spot.depth === 1 ? 1 : 0);
  const style = {
    width: box.w * cell, height: box.h * cell, transform: `translate3d(${px.x}px, ${px.y}px, 0)`,
    zIndex: Z[zone] + front, ...(holder ? { '--holder': holder } : {}),
  } as CSSProperties;

  return (
    <button
      ref={root} type="button" className="holt-piece" style={style} aria-label={label} data-piece={piece.id} data-zone={zone}
      data-edit={edit ? '' : undefined} data-hidden={hidden ? '' : undefined} data-selected={selected ? '' : undefined}
      data-pulse={pulse ? '' : undefined} data-held={holder ? '' : undefined} data-pending={piece.inFlight && !still ? '' : undefined}
      aria-pressed={edit ? Boolean(selected) : undefined}
      onClick={(event) => { event.stopPropagation(); onTap(piece.id); }}
      onPointerDown={onGrab ? (event) => onGrab(piece.id, event) : undefined}
    >
      <span ref={body} className="holt-art" style={{ width: '100%', height: '100%' }}>
        <PieceArt def={piece.def} variant={piece.item.variant} meta={piece.item.meta} flip={piece.spot.flip === true} box={box} cell={cell} loop={!still && !edit && piece.def.animated} />
      </span>
    </button>
  );
});

interface PieceArtProps {
  def: PieceDef;
  variant?: string | undefined;
  meta?: PlacedPiece['item']['meta'];
  flip: boolean;
  box: Pick<Box, 'w' | 'h'>;
  cell: number;
  loop?: boolean;
}

/** The picture inside its box, resting on the edge its zone touches. */
export const PieceArt = memo(function PieceArt({ def, variant, meta, flip, box, cell, loop }: PieceArtProps) {
  const { zone } = def;
  const w = box.w * cell;
  const h = box.h * cell;
  const shared = { itemId: def.itemId, decorative: true, ...(variant ? { variant } : {}), ...(meta ? { meta } : {}) };
  let art;
  if (zone === 'rack') {
    // blankets are drawn folded on a square; on the rail they hang long
    art = <span style={{ position: 'absolute', left: -w * 0.07, top: h * 0.06, transform: 'scaleY(1.55)', transformOrigin: '50% 0' }}><ItemArt {...shared} size={w * 1.14} /></span>;
  } else if (zone === 'shelf') {
    const board = cell * 0.17;
    art = <span style={{ position: 'absolute', left: w * 0.05, bottom: board }}><ItemArt {...shared} size={Math.min(w, box.h * cell * def.w) * 0.9} fit={def.w > 1 ? 'cells' : 'square'} /></span>;
  } else if (zone === 'rug') {
    // seen from a low angle: the full pattern, squeezed into the floor band
    const natural = def.h * cell;
    art = <span style={{ position: 'absolute', left: 0, top: 0, transform: `scaleY(${h / natural})`, transformOrigin: '50% 0' }}><ItemArt {...shared} size={w} fit="cells" /></span>;
  } else {
    art = <span style={{ position: 'absolute', left: 0, ...(zone === 'hang' ? { top: 0 } : { bottom: 0 }) }}><ItemArt {...shared} size={w} fit="cells" /></span>;
  }
  return (
    <span className={loop && LOOP[zone] ? LOOP[zone] : undefined} style={{ position: 'absolute', inset: 0 }}>
      <span style={{ position: 'absolute', inset: 0, ...(flip ? { transform: 'scaleX(-1)' } : {}) }}>{art}</span>
    </span>
  );
});
