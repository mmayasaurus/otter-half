import { memo, useId } from 'react';
import type { JSX } from 'react';
import type { Id } from '@/kits/rpg-engine';
import { describeBackdrop } from './describe';
import { r1, scatter } from './geom';
import type { Box, ScatterSpot } from './geom';
import { resolveRegion, resolveWeather, warnUnknown } from './ids';
import { AMBER, INK, NIGHT_SKY, PAPER, luma, mix, regionPalette, stageColor } from './palette';
import { HORIZONS, LANDMARKS, MOTIFS, REGION_ART } from './regions';
import type { Shape, Tone } from './regions';
import { Art, useLive } from './rig';
import type { BackdropVariant, MotifId, RegionBackdropProps, RegionId } from './types';
import { Weather } from './weather';

type Tones = Record<Tone, string>;

/** The colours of a place, by day or at dusk around a camp fire. */
export function tonesOf(regionId: Id, night = false): Tones {
  const { a, b, c } = regionPalette(regionId);
  const dim = (x: string, pct: number): string => (night ? mix(x, NIGHT_SKY, pct) : x);
  return {
    a: dim(a, 45), b: dim(b, 50), c: dim(c, 40),
    far: dim(mix(a, b, luma(a) < 60 ? 16 : 34), 52),
    deep: dim(mix(a, INK, luma(a) < 60 ? 0 : 42), 55),
    pale: dim(mix(a, PAPER, luma(a) < 110 ? 16 : 45), 50),
    stage: night ? mix(a, NIGHT_SKY, 25) : stageColor(a), paper: PAPER, amber: AMBER,
  };
}

export function Shapes({ shapes, tones, flat }: { shapes: readonly Shape[]; tones: Tones; flat?: string }): JSX.Element {
  return (
    <>
      {shapes.map((s, i) => {
        const color = flat ?? tones[s.k];
        return s.w
          ? <path key={i} d={s.d} fill="none" stroke={color} strokeWidth={s.w} strokeLinecap="round" strokeLinejoin="round" opacity={s.o} />
          : <path key={i} d={s.d} fill={color} opacity={s.o} />;
      })}
    </>
  );
}

const STEP = [0.75, 1, 1.3] as const;
export function Motif({ id, x, y, scale = 1, rot = 0, color, opacity }: { id: MotifId; x: number; y: number; scale?: number; rot?: number; color: string; opacity?: number }): JSX.Element {
  const m = MOTIFS[id];
  const paint = m.w ? { fill: 'none', stroke: color, strokeWidth: m.w, strokeLinecap: 'round', strokeLinejoin: 'round' } as const : { fill: color };
  return <path d={m.d} transform={`translate(${x} ${y}) rotate(${m.turn ? rot : r1(rot / 4)}) scale(${scale})`} opacity={opacity} {...paint} />;
}

/** The quiet box in the middle of a battle: heroes and Loose Ends stand here. */
export const BATTLE_CLEAR: Box = { x: 40, y: 120, w: 280, h: 100 };
const HORIZON_Y: Record<Exclude<BackdropVariant, 'map'>, number> = { battle: 140, scene: 158, camp: 158 };
const spots = new Map<string, ScatterSpot[]>();
/** Where the motif repeats: the same on every phone, worked out once. */
export function motifSpots(regionId: Id, variant: BackdropVariant): ScatterSpot[] {
  const key = `bg:${regionId}:${variant}`;
  let list = spots.get(key);
  if (!list) {
    list = variant === 'map' ? scatter({ key, count: 28, area: { x: 12, y: 16, w: 336, h: 608 }, gap: 44 })
      : variant === 'battle' ? scatter({ key, count: 10, area: { x: 12, y: 12, w: 336, h: 220 }, avoid: [BATTLE_CLEAR, { x: 40, y: 60, w: 280, h: 170 }] })
        : scatter({ key, count: variant === 'scene' ? 14 : 8, area: { x: 12, y: 12, w: 336, h: 118 }, gap: 34 });
    spots.set(key, list);
  }
  return list;
}

const STARS = [[24, 20], [66, 46], [104, 16], [148, 38], [186, 14], [226, 44], [262, 20], [304, 50], [340, 24]] as const;
const GROUND = (h: number): string => `M0 ${h}C50 ${h - 4} 110 ${h + 3} 180 ${h}S310 ${h - 3} 360 ${h + 1}V240H0Z`;

function Side({ regionId, tones }: { regionId: RegionId; tones: Tones }): JSX.Element {
  // Two soft banks down the edges; the middle stays calm so the node map reads.
  const wild = REGION_ART[regionId].horizon === 'mirror' ? 0.7 : 0.55;
  return (
    <g fill={tones.b} opacity={wild}>
      <path d="M0 0H40C58 70 22 130 36 200C52 280 16 340 34 420C50 500 20 560 44 640H0Z" />
      <path d="M360 0H326C304 60 342 130 322 214C306 290 344 350 324 440C308 510 338 580 318 640H360Z" />
    </g>
  );
}

export function Backdrop({ regionId, variant, tones }: { regionId: RegionId; variant: BackdropVariant; tones: Tones }): JSX.Element {
  const art = REGION_ART[regionId];
  const motif = regionPalette(regionId).motif as MotifId;
  const list = motifSpots(regionId, variant);
  if (variant === 'map') {
    return (
      <>
        <rect width="360" height="640" fill={tones.a} />
        <Side regionId={regionId} tones={tones} />
        {list.map((s, i) => {
          const middle = s.x > 48 && s.x < 312;
          return <Motif key={i} id={motif} x={s.x} y={s.y} scale={STEP[s.step] * 1.3} rot={s.rot} color={middle ? tones.b : tones.pale} opacity={middle ? 0.07 : 0.14} />;
        })}
      </>
    );
  }
  const camp = variant === 'camp';
  const h = HORIZON_Y[variant];
  const mark = LANDMARKS[regionId];
  const at = variant === 'battle' ? (art.landmark === 'left' ? 'translate(84 140) scale(0.58)' : 'translate(284 140) scale(0.58)') : regionId === 'tin-whistle-cliffs' ? 'translate(196 160) scale(1.05)' : 'translate(228 160) scale(0.95)';
  const shapes = HORIZONS[art.horizon](h);
  const mirrored = art.horizon === 'mirror';
  return (
    <>
      <rect width="360" height="240" fill={tones.a} />
      {list.map((s, i) => (s.y < h ? <Motif key={i} id={motif} x={s.x} y={s.y} scale={STEP[s.step]} rot={s.rot} color={camp ? tones.pale : luma(tones.a) < 110 ? tones.pale : tones.b} opacity={camp ? 0.2 : 0.18} /> : null))}
      {camp && <path d={STARS.map(([x, y]) => `M${x} ${y - 3}L${x + 0.9} ${y - 0.9}L${x + 3} ${y}L${x + 0.9} ${y + 0.9}L${x} ${y + 3}L${x - 0.9} ${y + 0.9}L${x - 3} ${y}L${x - 0.9} ${y - 0.9}Z`).join('')} fill={PAPER} opacity="0.85" />}
      <Shapes shapes={shapes} tones={tones} />
      {mark && <g transform={at}><Shapes shapes={camp ? mark.filter((s) => s.k !== 'amber' && (s.o ?? 1) === 1) : mark} tones={tones} flat={camp ? tones.b : undefined} /></g>}
      <path d={mirrored ? `M0 ${h}H360V240H0Z` : GROUND(h)} fill={tones.stage} />
      {mirrored && <g transform={`translate(0 ${2 * h}) scale(1 -1)`} opacity="0.35"><Shapes shapes={shapes} tones={tones} /></g>}
      {list.map((s, i) => (s.y >= h ? <Motif key={i} id={motif} x={s.x} y={s.y} scale={STEP[s.step]} rot={s.rot} color={tones.a} opacity={0.7} /> : null))}
    </>
  );
}

function RegionBackdropArt(p: RegionBackdropProps): JSX.Element {
  const live = useLive(p.still);
  const clip = useId();
  const known = resolveRegion(p.regionId);
  if (!known) warnUnknown('region', p.regionId);
  const regionId = known ?? 'pebble-harbor';
  const weather = p.variant === 'battle' ? resolveWeather(p.weather) : null;
  const map = p.variant === 'map';
  const high = map ? 640 : 240;
  const decorative = p.decorative ?? p.title === undefined;
  return (
    <Art
      p={{ ...p, decorative }} label={describeBackdrop(p)} box={[360, high]} live={live} clip size={['100%', '100%']}
      fit={map ? 'xMidYMin slice' : 'xMidYMax slice'} className="absolute inset-0 h-full w-full"
    >
      <clipPath id={clip}><rect width="360" height={high} /></clipPath>
      <g clipPath={`url(#${clip})`} data-region={regionId} data-variant={p.variant}>
        <Backdrop regionId={regionId} variant={p.variant} tones={tonesOf(regionId, p.variant === 'camp')} />
        {weather && <Weather id={weather} colors={regionPalette(regionId)} />}
        {p.variant !== 'camp' && <rect width="360" height={high} fill={NIGHT_SKY} style={{ opacity: 'var(--rw-dusk)' }} />}
      </g>
    </Art>
  );
}
/** Fills its positioned, clipping parent. Decorative unless titled. */
export const RegionBackdrop = memo(RegionBackdropArt) as (p: RegionBackdropProps) => JSX.Element;
