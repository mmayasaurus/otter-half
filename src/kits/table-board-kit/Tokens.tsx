// The one layer of pieces. At rest it draws the View's tokens; during a run it draws the animator's scene.
import { memo, useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { isChessKind } from './chess';
import type { Extra } from './controller';
import { cellOf, flipPoint } from './geometry';
import { pitRadii } from './Ground';
import { start, type Motion } from './motion';
import { PawArt } from './Paw';
import { Pebble, Pebbles } from './Pebbles';
import { Checker, ChessPiece, Disc, Stone } from './pieces';
import { stackSpot } from './riders/points';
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
  /** From the piece to the place of its count numeral, for pits and tall stacks. */
  tag: readonly [number, number] | null;
  numeral: string | null;
  theme: BoardTheme;
  px: number;
  upsideDown: boolean;
  dim: boolean;
  lifted: boolean;
  motion: Motion | undefined;
  fallback: PieceKind;
  render: BoardProps['renderToken'];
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
  return (
    <g data-tb-token={token.id} data-tb-at={token.cell} data-tb-side={token.side} transform={`translate(${p.x} ${p.y})`} opacity={p.dim ? 0.35 : undefined}>
      <g ref={mover}><g transform={turn || undefined}>{art}</g></g>
      {p.numeral !== null && p.tag && (
        <text
          data-tb-count="" x={p.tag[0]} y={p.tag[1] + 14} textAnchor="middle" fontSize={40} fontWeight={800} className="font-body tabular-nums"
          fill={p.theme.line} opacity={p.numeral === '0' ? 0.55 : 1} {...(pit ? {} : { stroke: p.theme.ground, strokeWidth: 9, strokeLinejoin: 'round', style: { paintOrder: 'stroke' } })}
        >
          {p.numeral}
        </text>
      )}
    </g>
  );
}, (a, b) => {
  const s = a.token;
  const t = b.token;
  return s.id === t.id && s.cell === t.cell && s.side === t.side && s.kind === t.kind && s.count === t.count && s.crowned === t.crowned && s.stack === t.stack
    && a.cell === b.cell && a.x === b.x && a.y === b.y && a.tag?.[0] === b.tag?.[0] && a.tag?.[1] === b.tag?.[1] && a.numeral === b.numeral
    && a.theme === b.theme && a.upsideDown === b.upsideDown && a.dim === b.dim && a.lifted === b.lifted && a.motion === b.motion
    && a.fallback === b.fallback && a.render === b.render && (a.render === undefined || a.px === b.px);
});

export interface TokenLayerProps {
  g: Geometry;
  flip: boolean;
  tokens: readonly Token[];
  motions?: ReadonlyMap<string, Motion>;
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
  const stacks = new Map<number, Token[]>();
  for (const t of p.tokens) if (t.stack !== undefined) stacks.set(t.cell, [...(stacks.get(t.cell) ?? []), t]);
  for (const list of stacks.values()) list.sort((a, b) => (a.stack ?? 0) - (b.stack ?? 0));
  const ordered = stacks.size ? [...p.tokens].sort((a, b) => (a.stack ?? 0) - (b.stack ?? 0)) : p.tokens;
  return (
    <g>
      {ordered.map((token) => {
        const cell = cellOf(g, token.cell) as Cell;
        const [cx, cy] = flipPoint(g, cell.x, cell.y, flip);
        const stack = stacks.get(token.cell);
        const height = stack && token.stack !== undefined ? stack.length : 1;
        const spot = stack && token.stack !== undefined ? stackSpot(cell, stack.indexOf(token), height, cy > g.height / 2) : { dx: 0, dy: 0, numeral: null };
        const pit = cell.shape === 'pit' || cell.shape === 'store';
        const tag: readonly [number, number] | null = pit && cell.tag
          ? (() => { const [tx, ty] = flipPoint(g, cell.tag.x, cell.tag.y, flip); return [tx - cx, ty - cy] as const; })()
          : [0, 0];
        return (
          <TokenView
            key={token.id} token={token} cell={cell} x={cx + spot.dx} y={cy + spot.dy} tag={tag}
            numeral={pit ? String(countOf(token)) : spot.numeral ?? (token.count !== undefined && token.count > 1 && token.kind !== 'pebbles' ? String(countOf(token)) : null)}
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
