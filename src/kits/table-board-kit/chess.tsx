// The chess set (spec 4.10): lighthouse, seahorse, sail, coronet, sea star, pebble. Each stands on the same foot.
import type { ReactElement } from 'react';
import type { ArtProps } from './art';
import { SHADOW, SHINE } from './looks';

export type ChessKind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
export const CHESS_KINDS: readonly ChessKind[] = ['K', 'Q', 'R', 'B', 'N', 'P'];
export const isChessKind = (kind: string | undefined): kind is ChessKind => CHESS_KINDS.includes(kind as ChessKind);

const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = (Math.PI * i) / 5 - Math.PI / 2;
  const r = i % 2 ? 6.2 : 14;
  return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r - 30).toFixed(1)}`;
}).join('L');

interface Part { body: string; shade: string; extra?: (p: ArtProps) => ReactElement }

const PARTS: Record<ChessKind, Part> = {
  P: {
    body: 'M-14 22C-10 14 -8 6 -7 0A14 14 0 1 1 7 0C8 6 10 14 14 22Z',
    shade: 'M3 22C4 14 4 6 3 1A14 14 0 0 0 13 -14A14 14 0 0 1 7 0C8 6 10 14 14 22Z',
  },
  R: {
    body: 'M-17 22L-13 -15H-20V-31H-10V-24H-5V-31H5V-24H10V-31H20V-15H13L17 22Z',
    shade: 'M6 22L4 -15H20V-20H13V-15L17 22Z',
    extra: ({ ink }) => (
      <>
        <path d="M-14.6 0L-15.6 9L15.6 9L14.6 0Z" fill={ink.edge} opacity={0.35} />
        <path d="M-20 -15H20" stroke={ink.edge} strokeWidth={3} />
      </>
    ),
  },
  N: {
    body: 'M14 22C22 6 21 -20 3 -34L-5 -32C-16 -30 -22 -22 -31 -13C-33 -7 -28 -3 -22 -5L-10 -8C-13 2 -16 12 -14 22Z',
    shade: 'M14 22C22 6 21 -20 3 -34C12 -18 10 4 3 22Z',
    extra: ({ ink, simple }) => (
      <>
        <path d="M11 -27L20 -30L16 -20L25 -19L18 -9L26 -5L18 1" fill={ink.body} stroke={ink.edge} strokeWidth={simple ? 5 : 4} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={-9} cy={-20} r={simple ? 4 : 3.2} fill={ink.edge} />
        {!simple && <path d="M-4 6C2 8 8 8 13 5M-6 14C1 16 8 16 14 13" fill="none" stroke={ink.edge} strokeWidth={2.4} strokeLinecap="round" opacity={0.6} />}
      </>
    ),
  },
  B: {
    body: 'M-13 22C-22 5 -13 -14 0 -28C13 -14 22 5 13 22Z',
    shade: 'M3 22C12 5 9 -12 0 -28C13 -14 22 5 13 22Z',
    extra: ({ ink, simple }) => (
      <>
        <circle cy={-32} r={5} fill={ink.body} stroke={ink.edge} strokeWidth={simple ? 4 : 3} />
        <path d="M-5 6L7 -12" stroke={ink.edge} strokeWidth={simple ? 6 : 5} strokeLinecap="round" />
      </>
    ),
  },
  Q: {
    body: 'M-16 22L-28 -17L-16 -5L-15 -27L-6 -8L0 -35L6 -8L15 -27L16 -5L28 -17L16 22Z',
    shade: 'M5 22L10 -2L16 -5L28 -17L16 22Z',
    extra: ({ ink }) => (
      <g fill={ink.body} stroke={ink.edge} strokeWidth={3}>
        {[[-28, -18], [-15, -28], [0, -36], [15, -28], [28, -18]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={4.4} />)}
      </g>
    ),
  },
  K: {
    body: 'M-16 22C-26 12 -29 -2 -22 -10C-15 -17 -5 -14 0 -7C5 -14 15 -17 22 -10C29 -2 26 12 16 22Z',
    shade: 'M5 22C16 12 21 0 18 -13C28 -8 28 11 16 22Z',
    extra: ({ ink, simple }) => (
      <>
        <path d={`M${STAR}Z`} fill={ink.body} stroke={ink.edge} strokeWidth={simple ? 4 : 3.4} strokeLinejoin="round" />
        {!simple && <path d="M0 -4V13" stroke={ink.edge} strokeWidth={3} strokeLinecap="round" opacity={0.6} />}
      </>
    ),
  },
};

export function ChessArt(p: ArtProps & { kind: ChessKind }): ReactElement {
  const { ink, tone, simple, texture } = p;
  const part = PARTS[p.kind];
  const outline = { stroke: ink.edge, strokeWidth: simple ? 5 : 4, strokeLinejoin: 'round' as const };
  return (
    <>
      <ellipse cy={41} rx={33} ry={6} fill={SHADOW} opacity={0.26} />
      <path d={part.body} fill={ink.body} {...outline} />
      <path d={part.shade} fill={ink.shade} />
      <path d={part.body} fill="none" {...outline} />
      {part.extra?.(p)}
      {texture === 'frost' && !simple && p.kind !== 'Q' && <path d="M-10 16C-11 10 -10 6 -9 2" fill="none" stroke={SHINE} strokeWidth={3} strokeLinecap="round" opacity={0.4} />}
      <rect x={-20} y={21} width={40} height={10} rx={4} fill={ink.body} {...outline} />
      <rect x={-29} y={30} width={58} height={12} rx={6} fill={ink.body} {...outline} />
      <path d="M-24 38.5H24" stroke={ink.shade} strokeWidth={3} strokeLinecap="round" />
      {!simple && (tone === 'dark'
        ? <path d="M-15 26H15" stroke={ink.edge} strokeWidth={3.4} strokeLinecap="round" />
        : <g fill={ink.edge}>{[-10, 0, 10].map((x) => <circle key={x} cx={x} cy={26} r={2.6} />)}</g>)}
    </>
  );
}
