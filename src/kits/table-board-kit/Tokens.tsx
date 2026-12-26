// The one layer of pieces. At rest it draws the View's tokens; during a run it draws the animator's scene.
import { memo, useContext, useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { isChessKind } from './chess';
import type { Extra } from './controller';
import { cellOf, flipPoint } from './geometry';
import type { Place } from './places';
import { pitRadii } from './Ground';
import { LookContext } from './look-context';
import { start, type Motion, type Point } from './motion';
import { PawArt } from './Paw';
import { Pebble, Pebbles } from './Pebbles';
import { Checker, ChessPiece, Disc, Stone } from './pieces';
import { countOf } from './scene';
import type { BoardProps, BoardTheme, Cell, Geometry, Token } from './types';

const KNOWN = ['disc', 'stone', 'checker', 'pebbles'];
export const isKnownKind = (kind: string | undefined): boolean => kind !== undefined && (KNOWN.includes(kind) || isChessKind(kind));

export type PieceKind = 'disc' | 'stone' | 'checker' | 'pebbles';
/** What a token without a kind is drawn as. */
export function defaultPiece(g: Geometry, piece: BoardProps['piece']): PieceKind {
  if (g.kind === 'pits') return 'pebbles';
  return piece ?? (g.kind === 'points' || g.kind === 'hex' ? 'stone' : 'disc');
}

/** The kit's own art for a token. */
export function KitArt({ token, fallback }: { token: Partial<Token>; fallback: PieceKind }): ReactElement {
  const kind = isKnownKind(token.kind) ? (token.kind as string) : fallback;
  const side = token.side === 'neutral' ? undefined : token.side;
  if (isChessKind(kind)) return <ChessPiece kind={kind} side={side} />;
  if (kind === 'pebbles') return <Pebbles count={countOf(token as Token)} seed={token.cell ?? 0} />;
  if (kind === 'checker') return <Checker side={side} crowned={token.crowned} />;
  return kind === 'stone' ? <Stone side={side} /> : <Disc side={side} />;
}

interface TokenViewProps {
  token: Token;
  cell: Cell;
  x: number;
  y: number;
  /** From the piece to the place of its own count, which pits and counted pieces have. */
  tagX: number;
  tagY: number;
  count: string | null;
  /** Pieces in the stack below this one, when they are too many to see. */
  height: string | null;
  theme: BoardTheme;
  px: number;
  upsideDown: boolean;
  dim: boolean;
  lifted: boolean;
  motion: Motion | undefined;
  fallback: PieceKind;
  render: BoardProps['renderToken'];
}

/** How many stand here, on a plain face over the rings: at 25 px a figure among them could not be read. */
function StackCount({ token, text }: { token: Token; text: string }): ReactElement | null {
  const look = useContext(LookContext);
  if (!look) return null;
  const ink = look.style[token.side === 'neutral' ? 'dark' : look.tones[token.side]];
  return (
    <g data-tb-height="">
      <circle r={37} fill={ink.body} />
      <text y={21} textAnchor="middle" fontSize={text.length > 1 ? 52 : 60} fontWeight={800} className="font-body tabular-nums" fill={ink.edge}>{text}</text>
    </g>
  );
}

const TokenView = memo(function TokenView(p: TokenViewProps): ReactElement {
  const { token, cell, motion } = p;
  const mover = useRef<SVGGElement>(null);
  // Before paint, so a piece never shows at its new place before its motion begins.
  useLayoutEffect(() => start(mover.current, motion), [motion]);

  const pit = cell.shape === 'pit' || cell.shape === 'store';
  const custom: ReactNode = p.render?.(token, p.px);
  let art: ReactNode;
  if (custom !== undefined) art = custom;
  else if (pit && (token.kind ?? p.fallback) === 'pebbles') {
    const [rx, ry] = pitRadii(cell);
    art = <Pebbles count={p.lifted ? 0 : countOf(token)} seed={token.cell} rx={rx} ry={ry} numeral={false} />;
  } else art = <KitArt token={token} fallback={p.fallback} />;
  const turn = `${pit ? '' : `scale(${Math.round((cell.r / 42) * 1000) / 1000})`}${p.upsideDown ? ' rotate(180)' : ''}`;
  const count = p.count !== null && (
    <text
      data-tb-count="" x={p.tagX} y={p.tagY + 14} textAnchor="middle" fontSize={40} fontWeight={800} className="font-body tabular-nums"
      fill={p.theme.line} opacity={p.count === '0' ? 0.55 : 1} {...(pit ? {} : { stroke: p.theme.ground, strokeWidth: 9, strokeLinejoin: 'round', style: { paintOrder: 'stroke' } })}
    >
      {p.count}
    </text>
  );
  return (
    <g data-tb-token={token.id} data-tb-at={token.cell} data-tb-side={token.side} transform={`translate(${p.x} ${p.y})`} opacity={p.dim ? 0.35 : undefined}>
      <g ref={mover}>
        <g transform={turn || undefined}>{art}</g>
        {!pit && count}
        {p.height !== null && <StackCount token={token} text={p.height} />}
      </g>
      {pit && count}
    </g>
  );
}, (a, b) => {
  const s = a.token;
  const t = b.token;
  return s.id === t.id && s.cell === t.cell && s.side === t.side && s.kind === t.kind && s.count === t.count && s.crowned === t.crowned && s.stack === t.stack
    && a.cell === b.cell && a.x === b.x && a.y === b.y && a.tagX === b.tagX && a.tagY === b.tagY && a.count === b.count && a.height === b.height
    && a.theme === b.theme && a.upsideDown === b.upsideDown && a.dim === b.dim && a.lifted === b.lifted && a.motion === b.motion
    && a.fallback === b.fallback && a.render === b.render && (a.render === undefined || a.px === b.px);
});

export interface TokenLayerProps {
  g: Geometry;
  flip: boolean;
  /** Every piece where it stands, in drawing order. */
  places: readonly Place[];
  motions?: ReadonlyMap<string, Motion>;
  pins?: ReadonlyMap<string, Point>;
  lifted?: readonly number[];
  theme: BoardTheme;
  /** px of 100 units on screen. */
  scale: number;
  fallback: PieceKind;
  rotateSide: 0 | 1 | null;
  dimToken: string | null;
  render: BoardProps['renderToken'];
}

export function TokenLayer(p: TokenLayerProps): ReactElement {
  const { g, flip } = p;
  return (
    <g>
      {p.places.map(({ token, cell, x, y, numeral: height }) => {
        const [px, py] = p.pins?.get(token.id) ?? [x, y];
        const pit = cell.shape === 'pit' || cell.shape === 'store';
        const [tx, ty] = pit && cell.tag ? flipPoint(g, cell.tag.x, cell.tag.y, flip) : [px, py];
        return (
          <TokenView
            key={token.id} token={token} cell={cell} x={px} y={py} tagX={tx - px} tagY={ty - py} height={height}
            count={pit ? String(countOf(token)) : token.count !== undefined && token.count > 1 && token.kind !== 'pebbles' ? String(countOf(token)) : null}
            theme={p.theme} px={(p.scale * cell.r) / 42} upsideDown={p.rotateSide !== null && token.side === p.rotateSide}
            dim={p.dimToken === token.id} lifted={p.lifted?.includes(token.cell) ?? false} motion={p.motions?.get(token.id)}
            fallback={p.fallback} render={p.render}
          />
        );
      })}
    </g>
  );
}

const PAW_IN_MS = 90;
const PAW_OUT_MS = 120;

function ExtraView({ extra, g }: { extra: Extra; g: Geometry }): ReactElement {
  const outer = useRef<SVGGElement>(null);
  const inner = useRef<SVGGElement>(null);
  const { motion, kind, ms } = extra;
  useLayoutEffect(() => start(inner.current, motion && { ...motion, stay: true }), [motion]);
  useLayoutEffect(() => {
    if (kind !== 'paw') return;
    const on = Math.min(0.4, PAW_IN_MS / ms);
    const off = Math.max(0.6, 1 - PAW_OUT_MS / ms);
    return start(outer.current, { ms, stay: true, frames: [{ opacity: 0, offset: 0 }, { opacity: 1, offset: on }, { opacity: 1, offset: off }, { opacity: 0, offset: 1 }] });
  }, [kind, ms]);
  const source = extra.cell !== undefined ? cellOf(g, extra.cell) : undefined;
  return (
    <g data-tb-extra={kind} transform={`translate(${extra.x} ${extra.y})`}>
      <g ref={outer}>
        <g ref={inner}>
          {kind === 'pebble' && <Pebble x={0} y={0} tint={1} />}
          {kind === 'heap' && source && <Pebbles count={extra.count ?? 0} seed={source.id} rx={pitRadii(source)[0]} ry={Math.min(48, pitRadii(source)[1])} numeral={false} />}
          {kind === 'paw' && extra.paw && <g transform="translate(24 27)"><PawArt look={extra.paw} /></g>}
        </g>
      </g>
    </g>
  );
}

export const ExtraLayer = ({ extras, g, paws }: { extras: readonly Extra[]; g: Geometry; paws: boolean }): ReactElement => (
  <g>{extras.filter((e) => (e.kind === 'paw') === paws).map((e) => <ExtraView key={e.id} extra={e} g={g} />)}</g>
);
