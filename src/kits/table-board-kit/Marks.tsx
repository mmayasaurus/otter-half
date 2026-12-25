// The mark table of spec 4.6: every kind is its own shape, so none of them depends on colour.
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import type { Seat } from '@/kits/table-core-kit';
import { cellOf, flipPoint } from './geometry';
import { hexPoints, isWell, pitRadii } from './Ground';
import { animate } from './motion';
import type { BoardTheme, Cell, Geometry, MarkKind, PieceStyle, Stroke, Tone } from './types';

const LOW: readonly MarkKind[] = ['last-from', 'last-to', 'selected', 'threat'];
/** In a rack hole or on a backgammon point a piece would cover its own mark, so nothing goes underneath there. */
const over = ({ cell, well }: Spot): boolean => cell.shape === 'triangle' || (well && cell.shape === 'circle');
const layerOf = (kind: MarkKind, spot: Spot): 'low' | 'high' =>
  LOW.includes(kind) && !over(spot) && !(kind === 'last-to' && spot.cell.shape !== 'square') ? 'low' : 'high';
/** Drawn in this order, whatever order the View sent them in. */
export const MARK_ORDER: readonly MarkKind[] = [
  'last-from', 'last-to', 'selected', 'threat', 'forced', 'legal', 'capture', 'ghost', 'hint', 'win', 'hit', 'miss',
];
/** Invitations to act make no sense while pieces are moving. */
export const HIDDEN_WHILE_HELD: readonly MarkKind[] = ['legal', 'capture', 'selected', 'ghost', 'forced', 'hint'];

interface Inks { main: string; alert: string; halo: string }
interface Spot { cell: Cell; well: boolean; ink: Inks }

const polar = (r: number, deg: number): string => `${(r * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;

/** A ring that follows the cell: circle, pit or store. In a rack hole it stays inside the hole. */
function Ring({ spot, grow, ...rest }: { spot: Spot; grow: number; strokeWidth: number; stroke: string; strokeDasharray?: string; opacity?: number; strokeLinecap?: 'round' }): ReactElement {
  const { cell } = spot;
  if (cell.shape === 'pit' || cell.shape === 'store') {
    const [rx, ry] = pitRadii(cell);
    const g = Math.min(grow, 3);
    return cell.shape === 'store'
      ? <rect x={-rx - g} y={-ry - g} width={2 * (rx + g)} height={2 * (ry + g)} rx={rx + g} fill="none" {...rest} />
      : <ellipse rx={rx + g} ry={ry + g} fill="none" {...rest} />;
  }
  return <circle r={ringRadius(spot, grow)} fill="none" {...rest} />;
}
const ringRadius = ({ cell, well }: Spot, grow: number): number => (well ? cell.r - 12 + grow : Math.min(cell.r + grow, 49));

/** Draws a line shape twice: a wider one in the halo colour, then the mark itself. */
const Halo = ({ ink, colour, width, children }: { ink: Inks; colour: string; width: number; children: ReactNode }): ReactElement => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <g stroke={ink.halo} strokeWidth={width + 6}>{children}</g>
    <g stroke={colour} strokeWidth={width}>{children}</g>
  </g>
);

const TILE = { x: -50, y: -50, width: 100, height: 100 };
const CORNERS = 'M-44 -24V-44H-24M24 -44H44V-24M44 24V44H24M-24 44H-44V24';
const STAR = `M${Array.from({ length: 10 }, (_, i) => polar(i % 2 ? 9.5 : 20, i * 36 - 90)).join('L')}Z`;
const BURST = `M${Array.from({ length: 16 }, (_, i) => polar(i % 2 ? 17 : 32, i * 22.5 - 90)).join('L')}ZM9 0A9 9 0 1 0 -9 0A9 9 0 1 0 9 0Z`;

function Breathing({ still, children }: { still: boolean; children: ReactNode }): ReactElement {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    if (still) return;
    return animate(ref.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 1400, iterations: Infinity, easing: 'ease-in-out' });
  }, [still]);
  return <g ref={ref}>{children}</g>;
}

function lowMark(kind: MarkKind, spot: Spot): ReactElement | null {
  const { cell, ink } = spot;
  const tile = cell.shape === 'square';
  const wash = (colour: string, opacity: number): ReactElement => {
    if (tile) return <rect {...TILE} fill={colour} opacity={opacity} />;
    if (cell.shape === 'hex') return <polygon points={hexPoints(0, 0)} fill={colour} opacity={opacity} />;
    if (cell.shape === 'circle' || cell.shape === 'triangle') return <circle r={cell.r} fill={colour} opacity={opacity} />;
    const [rx, ry] = pitRadii(cell);
    return <rect x={-rx} y={-ry} width={2 * rx} height={2 * ry} rx={rx} fill={colour} opacity={opacity} />;
  };
  switch (kind) {
    case 'last-from':
      return tile
        ? <>{wash(ink.main, 0.18)}<path d={CORNERS} fill="none" stroke={ink.main} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /></>
        : <>{over(spot) && <Ring spot={spot} grow={2} stroke={ink.halo} strokeWidth={9} />}<Ring spot={spot} grow={2} stroke={ink.main} strokeWidth={4} strokeDasharray="9 9" strokeLinecap="round" /></>;
    case 'last-to':
      return tile ? wash(ink.main, 0.3) : null;
    case 'selected':
      return tile
        ? <>{wash(ink.main, 0.38)}<rect x={-47} y={-47} width={94} height={94} fill="none" stroke={ink.main} strokeWidth={6} /></>
        : <>{over(spot) && <Ring spot={spot} grow={5} stroke={ink.halo} strokeWidth={13} />}<Ring spot={spot} grow={5} stroke={ink.main} strokeWidth={7} /></>;
    case 'threat': {
      const reach = tile ? 46 : Math.min(cell.r, 44) * 0.68;
      return (
        <>
          {wash(ink.alert, 0.3)}
          <path d={tile ? `M${reach} ${-reach}V${-reach + 24}L${reach - 24} ${-reach}Z` : `M${reach + 6} ${-reach - 6}V${-reach + 16}L${reach - 16} ${-reach - 6}Z`} fill={ink.alert} stroke={ink.halo} strokeWidth={3} strokeLinejoin="round" />
        </>
      );
    }
    default:
      return null;
  }
}

function highMark(kind: MarkKind, spot: Spot, still: boolean, ghost: ReactNode): ReactElement | null {
  const { cell, ink } = spot;
  switch (kind) {
    case 'last-to':
      return cell.shape === 'square' ? null : <path d="M0 -15L15 0L0 15L-15 0Z" fill={ink.main} stroke={ink.halo} strokeWidth={4} strokeLinejoin="round" />;
    case 'forced':
      return (
        <Breathing still={still}>
          <Ring spot={spot} grow={3} stroke={ink.halo} strokeWidth={10} />
          <Ring spot={spot} grow={3} stroke={ink.alert} strokeWidth={4} />
          <Ring spot={spot} grow={9} stroke={ink.alert} strokeWidth={3} />
        </Breathing>
      );
    case 'legal':
      return <circle r={14} fill={ink.main} stroke={ink.halo} strokeWidth={3} />;
    case 'capture': {
      const r = ringRadius(spot, 4);
      const arcs = [0, 90, 180, 270].map((d) => `M${polar(r, d + 18)}A${r} ${r} 0 0 1 ${polar(r, d + 72)}`).join('');
      return <Halo ink={ink} colour={ink.main} width={8}><path d={arcs} /></Halo>;
    }
    case 'ghost':
      return <>{ghost}</>;
    case 'hint':
      return <Halo ink={ink} colour={ink.main} width={5}><path d={STAR} /></Halo>;
    case 'win': {
      const r = ringRadius(spot, 2);
      const ticks = Array.from({ length: 16 }, (_, i) => `M${polar(r - (i % 2 ? 4 : 9), i * 22.5)}L${polar(r + (i % 2 ? 2 : 4), i * 22.5)}`).join('');
      return <Halo ink={ink} colour={ink.main} width={5}><path d={ticks} /></Halo>;
    }
    case 'hit':
      return <path d={BURST} fillRule="evenodd" fill={ink.alert} stroke={ink.halo} strokeWidth={3} strokeLinejoin="round" />;
    case 'miss':
      return <g opacity={0.85}><Halo ink={ink} colour={ink.main} width={5}><circle r={11} /><circle r={23} /></Halo></g>;
    default:
      return null;
  }
}

export interface PlacedMark {
  kind: MarkKind;
  cell: Cell;
  side?: Seat;
  ghost?: ReactNode;
  /** From the cell's centre to where the mark belongs, as drawn; only stacks need it. */
  shift?: readonly [dx: number, dy: number];
}

/** One layer of marks. `ghost` art is supplied by the board, which knows how pieces are drawn. */
export function MarkLayer({ g, flip, theme, marks, layer, still }: {
  g: Geometry; flip: boolean; theme: BoardTheme; marks: readonly PlacedMark[]; layer: 'low' | 'high'; still: boolean;
}): ReactElement {
  return (
    <g>
      {marks.map(({ kind, cell, ghost, shift }) => {
        const well = isWell(g, cell);
        const ink: Inks = well ? { main: theme.wellMark, alert: theme.wellMark, halo: theme.well } : { main: theme.mark, alert: theme.alert, halo: theme.ground };
        const spot: Spot = { cell, well, ink };
        if (layerOf(kind, spot) !== layer) return null;
        const art = highMark(kind, spot, still, ghost) ?? lowMark(kind, spot);
        if (!art) return null;
        const [x, y] = flipPoint(g, cell.x, cell.y, flip);
        return <g key={`${cell.id}-${kind}`} data-tb-mark={kind} data-tb-mark-cell={cell.id} transform={`translate(${x + (shift?.[0] ?? 0)} ${y + (shift?.[1] ?? 0)})`}>{art}</g>;
      })}
    </g>
  );
}

/** The dashed ring around a piece that is only being considered. */
export function GhostRing({ cell, well, ink }: { cell: Cell; well: boolean; ink: PieceStyle['dark'] }): ReactElement {
  const r = ringRadius({ cell, well, ink: { main: '', alert: '', halo: '' } }, 3);
  return (
    <g fill="none">
      <circle r={r} stroke={ink.body} strokeWidth={6} opacity={0.75} />
      <circle r={r} stroke={ink.edge} strokeWidth={3} strokeDasharray="10 8" strokeLinecap="round" />
    </g>
  );
}

/** A round-capped line through cell centres, a little longer than the line itself. */
export function StrokeLine({ g, flip, stroke, theme, style, tones, drawMs = 0 }: {
  g: Geometry; flip: boolean; stroke: Stroke; theme: BoardTheme; style: PieceStyle; tones: readonly [Tone, Tone]; drawMs?: number;
}): ReactElement | null {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!drawMs || !ref.current) return;
    const stops = [...ref.current.querySelectorAll('path')].map((p) => (
      animate(p, [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: drawMs, easing: 'ease-out' })));
    return () => stops.forEach((stop) => stop());
  }, [drawMs]);
  const pts = stroke.cells.map((id) => cellOf(g, id)).filter((c) => c !== undefined).map((c) => flipPoint(g, c.x, c.y, flip));
  const [a, b] = pts;
  const [y, z] = pts.slice(-2);
  if (!a || !b || !y || !z) return null;
  const extend = (p: [number, number], away: [number, number]): [number, number] => {
    const d = Math.hypot(p[0] - away[0], p[1] - away[1]) || 1;
    return [p[0] + ((p[0] - away[0]) / d) * 22, p[1] + ((p[1] - away[1]) / d) * 22];
  };
  const path = `M${[extend(a, b), ...pts.slice(1, -1), extend(z, y)].map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`;
  const ink = stroke.side !== undefined ? style[tones[stroke.side]] : { body: theme.mark, edge: theme.ground };
  return (
    <g ref={ref} data-tb-stroke="" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} pathLength={1} stroke={ink.edge} strokeWidth={20} opacity={0.55} />
      <path d={path} pathLength={1} stroke={ink.body} strokeWidth={14} />
      <path d={path} pathLength={1} stroke={ink.edge} strokeWidth={4} />
    </g>
  );
}
