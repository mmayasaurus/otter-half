// Disc, Stone, Checker and ChessPiece: art plus the look it is drawn in.
import { useContext, type ReactElement, type ReactNode } from 'react';
import { CheckerArt, DiscArt, StoneArt, type ArtProps } from './art';
import { ChessArt, type ChessKind } from './chess';
import { DEFAULT_TONES, LookContext, useBoardLook } from './look-context';
import type { PieceProps, PieceStyle, Tone } from './types';

const SIMPLE_UNDER_PX = 30;

interface FrameProps extends PieceProps { draw(art: ArtProps): ReactNode }

/** Inside a board the look comes from the board, so a hundred stones do not each listen to the settings. */
function Piece(p: FrameProps): ReactElement {
  const board = useContext(LookContext);
  return board ? <Drawn {...p} style={board.style} tones={board.tones} boardSimple={board.simple} /> : <Alone {...p} />;
}

function Alone(p: FrameProps): ReactElement {
  const { style } = useBoardLook();
  return <Drawn {...p} style={style} tones={DEFAULT_TONES} boardSimple={false} />;
}

function Drawn({ side, tone, size, detail, title, draw, style, tones, boardSimple }: FrameProps & {
  style: PieceStyle; tones: readonly [Tone, Tone]; boardSimple: boolean;
}): ReactElement {
  const shown: Tone = tone ?? (side !== undefined ? tones[side] : 'dark');
  const simple = detail ? detail === 'simple' : size !== undefined ? size < SIMPLE_UNDER_PX : boardSimple;
  const art = draw({ ink: style[shown], tone: shown, texture: style.texture, simple });
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true as const };
  if (size === undefined) return <g {...a11y}>{art}</g>;
  return <svg {...a11y} width={size} height={size} viewBox="-50 -50 100 100" className="block shrink-0">{art}</svg>;
}

export const Disc = (p: PieceProps): ReactElement => <Piece {...p} draw={(a) => <DiscArt {...a} />} />;
export const Stone = (p: PieceProps): ReactElement => <Piece {...p} draw={(a) => <StoneArt {...a} />} />;
export const Checker = ({ crowned, ...p }: PieceProps & { crowned?: boolean }): ReactElement => (
  <Piece {...p} draw={(a) => <CheckerArt {...a} crowned={crowned} />} />
);
export const ChessPiece = ({ kind, ...p }: PieceProps & { kind: ChessKind }): ReactElement => (
  <Piece {...p} draw={(a) => <ChessArt {...a} kind={kind} />} />
);
