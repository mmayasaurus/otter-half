// The board of this game and the pieces on it, for the View and the rule demos.
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { ChessPiece, squareGrid } from '@/kits/table-board-kit';
import type { Token, Tone } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import { seatOf, squareOf } from './engine';
import type { Man, Piece } from './engine';

/** Cell 0 is a8 and 63 is h1, the order of the FEN. */
export const GRID = squareGrid(8, 8, { checkered: true, coords: true });

export type Kind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export const kindOf = (p: Piece): Kind => p.toUpperCase() as Kind;
export const tonesOf = (light: Seat): [Tone, Tone] => (light === 0 ? ['light', 'dark'] : ['dark', 'light']);
/** A piece is named after the square it stands on, so the same position always gives the same tokens. */
export const tokensOf = (men: readonly Man[], light: Seat): Token[] =>
  men.map((m) => ({ id: squareOf(m.cell), cell: m.cell, side: seatOf(m.colour, light), kind: kindOf(m.piece) }));

export const FALL_MS = 420;
const FOOT = '0px 36px';
/** Lying across its own square: the foot moves left and up so that nothing leaves the square. */
const pose = (part: number, turn: number): string => `translate(${-27 * part}px, ${-15 * part}px) rotate(${turn}deg)`;
const RESTING = pose(1, 78);

/** The mated king, tipped over. `falling` plays the tumble once; later it simply lies there. */
export function LyingKing({ tone, falling, size }: { tone?: Tone; falling?: boolean; size?: number }): ReactElement {
  const g = useRef<SVGGElement>(null);
  const reduced = useReducedMotion();
  const tumble = useRef(Boolean(falling) && !reduced);
  useEffect(() => {
    if (!tumble.current) return;
    tumble.current = false;
    g.current?.animate?.(
      [
        { transform: pose(0, 0), easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: pose(1, 78), offset: 0.7, easing: 'ease-out' },
        { transform: pose(1, 74), offset: 0.85, easing: 'ease-in' },
        { transform: RESTING },
      ],
      { duration: FALL_MS },
    );
  }, []);
  return (
    <g ref={g} data-lying-king="" style={{ transform: RESTING, transformOrigin: FOOT, transformBox: 'view-box' }}>
      <ChessPiece kind="K" {...(tone ? { tone } : {})} {...(size ? { size } : {})} />
    </g>
  );
}

export interface Fallen { cell: number; falling: boolean }

/** `renderToken` for the pieces that are not simply standing: a mated king, and a piece under a ghost. The kit draws the rest. */
export function pieceArt(tones: [Tone, Tone], fallen: Fallen | null, underGhost: number | null = null): ((t: Token) => ReactNode) | undefined {
  if (!fallen && underGhost === null) return undefined;
  return (t) => {
    if (t.side === 'neutral') return undefined;
    if (t.kind === 'K' && t.cell === fallen?.cell) return <LyingKing tone={tones[t.side]} falling={fallen.falling} />;
    return t.cell === underGhost ? <g opacity={0.3}><ChessPiece kind={t.kind as Kind} tone={tones[t.side]} /></g> : undefined;
  };
}
