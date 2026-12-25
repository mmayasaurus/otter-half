// The drawings behind every piece: plain functions of ink, in a 100-unit box centred on (0, 0), radius 42.
import type { ReactElement } from 'react';
import { SHADOW, SHINE } from './looks';
import type { PieceInk, PieceStyle, Tone } from './types';

export interface ArtProps {
  ink: PieceInk;
  tone: Tone;
  texture: PieceStyle['texture'];
  simple: boolean;
}

const ring = (n: number, radius: number, phase = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n + phase - Math.PI / 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });
const n1 = (n: number): number => Math.round(n * 10) / 10;

const SPECKLES = [[-24, 10, 2.2], [-12, -25, 1.8], [17, -21, 2.4], [27, 6, 1.7], [10, 27, 2], [-20, 24, 1.6], [2, -33, 1.5]] as const;

/** Surface detail that carries no meaning. It stays under the pattern and never competes with it. */
function Texture({ ink, texture, r }: { ink: PieceInk; texture: PieceStyle['texture']; r: number }): ReactElement {
  if (texture === 'speckle') {
    return <g fill={ink.edge} opacity={0.32}>{SPECKLES.map(([x, y, s]) => <circle key={`${x}`} cx={x} cy={y} r={s} />)}</g>;
  }
  if (texture === 'ridge') {
    const d = ring(18, r - 4).map(([x, y], i) => {
      const [ix, iy] = ring(18, r - 9)[i] as [number, number];
      return `M${n1(x)} ${n1(y)}L${n1(ix)} ${n1(iy)}`;
    });
    return <path d={d.join('')} stroke={ink.edge} strokeWidth={2} strokeLinecap="round" opacity={0.4} />;
  }
  return (
    <g fill="none" stroke={SHINE} strokeLinecap="round">
      <path d={`M${n1(-r * 0.8)} ${n1(-r * 0.28)}A${n1(r * 0.85)} ${n1(r * 0.85)} 0 0 1 ${n1(-r * 0.12)} ${n1(-r * 0.84)}`} strokeWidth={4} opacity={0.42} />
      <path d={`M${n1(r * 0.12)} ${n1(-r * 0.84)}A${n1(r * 0.85)} ${n1(r * 0.85)} 0 0 1 ${n1(r * 0.3)} ${n1(-r * 0.8)}`} strokeWidth={4} opacity={0.3} />
    </g>
  );
}

const crescent = (r: number, y: number): string =>
  `M${-r} ${y}A${r} ${r} 0 0 0 ${r} ${y}A${n1(r * 1.04)} ${n1(r * 0.82)} 0 0 1 ${-r} ${y}Z`;

function Face({ ink, texture, simple, y = 0, r = 40 }: ArtProps & { y?: number; r?: number }): ReactElement {
  return (
    <g transform={y ? `translate(0 ${y})` : undefined}>
      <circle r={r} fill={ink.body} />
      <path d={crescent(r - 1, 2)} fill={ink.shade} />
      {!simple && <Texture ink={ink} texture={texture} r={r} />}
      <circle r={r} fill="none" stroke={ink.edge} strokeWidth={4} />
    </g>
  );
}

const Ground = ({ y = 6, rx = 42, ry = 40 }: { y?: number; rx?: number; ry?: number }): ReactElement => (
  <ellipse cy={y} rx={rx} ry={ry} fill={SHADOW} opacity={0.24} />
);

/** Rings for dark, dots for light: how the two sides differ when colour is taken away. */
function DiscPattern({ ink, tone, simple, y = 0 }: ArtProps & { y?: number }): ReactElement {
  if (tone === 'dark') {
    return (
      <g fill="none" stroke={ink.edge} transform={y ? `translate(0 ${y})` : undefined}>
        {simple ? <circle r={22} strokeWidth={8} /> : <><circle r={28} strokeWidth={5} /><circle r={16} strokeWidth={5} /></>}
      </g>
    );
  }
  return (
    <g fill={ink.edge} transform={y ? `translate(0 ${y})` : undefined}>
      {simple ? <circle r={12} /> : <><circle r={8} />{ring(6, 24).map(([cx, cy], i) => <circle key={i} cx={n1(cx)} cy={n1(cy)} r={5} />)}</>}
    </g>
  );
}

export function DiscArt(p: ArtProps): ReactElement {
  return <><Ground /><Face {...p} /><DiscPattern {...p} /></>;
}

export function StoneArt(p: ArtProps): ReactElement {
  const { ink, tone } = p;
  return (
    <>
      <Ground y={7} />
      <Face {...p} />
      <ellipse cx={-11} cy={-17} rx={17} ry={10} fill={SHINE} opacity={tone === 'dark' ? 0.16 : 0.5} transform="rotate(-24 -11 -17)" />
      {tone === 'dark' ? <circle r={24} fill="none" stroke={ink.edge} strokeWidth={5} /> : <circle r={11} fill={ink.edge} />}
    </>
  );
}

function Rim({ ink, tone, y }: ArtProps & { y: number }): ReactElement {
  return tone === 'dark' ? (
    <circle cy={y} r={31} fill="none" stroke={ink.edge} strokeWidth={4} />
  ) : (
    <g fill={ink.edge}>{ring(8, 30).map(([cx, cy], i) => <circle key={i} cx={n1(cx)} cy={n1(cy + y)} r={3.6} />)}</g>
  );
}

const Lip = ({ ink, y, r }: { ink: PieceInk; y: number; r: number }): ReactElement => (
  <circle cy={y} r={r} fill={ink.shade} stroke={ink.edge} strokeWidth={4} />
);

export function CheckerArt(p: ArtProps & { crowned?: boolean }): ReactElement {
  if (!p.crowned) {
    return <><Ground y={9} /><Lip ink={p.ink} y={4} r={38} /><Face {...p} y={-2} r={38} /><DiscPattern {...p} y={-2} /></>;
  }
  return (
    <>
      <Ground y={11} />
      <Lip ink={p.ink} y={6} r={37} />
      <Lip ink={p.ink} y={0} r={37} />
      <Face {...p} y={-7} r={37} simple />
      <Rim {...p} y={-7} />
      <path d="M-17 6L-17 -13L-8.5 -5L0 -20L8.5 -5L17 -13L17 6Z" fill={p.ink.edge} stroke={p.ink.edge} strokeWidth={3} strokeLinejoin="round" />
      <path d="M-14 1H14" stroke={p.ink.body} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}
