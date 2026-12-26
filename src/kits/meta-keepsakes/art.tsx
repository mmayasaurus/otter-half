// All drawings of the Logbook, in code: stones, the cairn and shells. Colours come from the theme's tokens, so
// both themes work; every shape is seeded by an id, so a stone or shell always looks like itself.
import { useId, useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import './art.css';
import { fnv1a, seeded } from './hash';
import type { SetItem, Tier } from './types';

type Point = readonly [x: number, y: number];
const n1 = (n: number): string => n.toFixed(1);
const token = (name: string): string => `var(--oh-${name})`;
const mix = (a: string, share: number, b: string): string => `color-mix(in oklab, ${a} ${share}%, ${b})`;

/** A closed, smooth line through the points (Catmull-Rom as cubic curves). */
function smooth(points: readonly Point[]): string {
  const at = (i: number): Point => points[(i + points.length) % points.length]!;
  let d = `M${n1(at(0)[0])} ${n1(at(0)[1])}`;
  for (let i = 0; i < points.length; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return `${d}Z`;
}

/** A lumpy pebble that keeps its lumps. */
function pebble(id: string, cx: number, cy: number, rx: number, ry: number): string {
  const next = seeded(fnv1a(id));
  const turn = next() * Math.PI;
  return smooth(Array.from({ length: 9 }, (_, i) => {
    const a = turn + (i / 9) * Math.PI * 2;
    const r = 0.9 + next() * 0.1;
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r] as const;
  }));
}

// ----- stones --------------------------------------------------------------------------------------------------

const STONE: Readonly<Record<Tier, { fill: string; light: string; edge: string }>> = {
  0: { fill: token('surface-2'), light: token('surface'), edge: token('line-strong') },
  1: { fill: mix(token('warn'), 26, token('shell-soft')), light: mix(token('shell-soft'), 70, token('surface')), edge: token('warn') },
  2: { fill: mix(token('cove'), 34, token('primary-soft')), light: mix(token('primary-soft'), 60, token('surface')), edge: token('primary') },
  3: { fill: mix(token('pearl'), 30, token('pearl-soft')), light: mix(token('pearl-soft'), 40, token('surface')), edge: token('pearl') },
};

function StoneDefs({ id, tier }: { id: string; tier: Tier }) {
  return (
    <radialGradient id={id} cx="36%" cy="26%" r="85%">
      <stop offset="0" stopColor={STONE[tier].light} />
      <stop offset="1" stopColor={STONE[tier].fill} />
    </radialGradient>
  );
}

function Speckles({ id, cx, cy, rx, ry, count, color }: { id: string; cx: number; cy: number; rx: number; ry: number; count: number; color: string }) {
  const next = seeded(fnv1a(`${id}|speckles`));
  return (
    <g fill={color} opacity={0.4}>
      {Array.from({ length: count }, (_, i) => {
        const a = next() * Math.PI * 2;
        const r = 0.35 + next() * 0.45;
        return <circle key={i} cx={n1(cx + Math.cos(a) * rx * r)} cy={n1(cy + Math.sin(a) * ry * r)} r={n1(0.8 + next() * 1.1)} />;
      })}
    </g>
  );
}

export interface MedallionProps {
  id: string;
  icon: string;
  tier: Tier;
  size?: number;
  /** How many stones it can have at all; draws that many pebbles underneath. */
  of?: number;
  /** Accessible name. Without it the medallion is decoration. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/** One Keystone: its own stone with the icon on it, and a row of one to three pebbles for the tier. */
export function Medallion({ id, icon, tier, size = 56, of = 3, label, className, style }: MedallionProps) {
  const key = useId();
  const stone = STONE[tier];
  const outline = useMemo(() => pebble(id, 50, 45, 44, 42), [id]);
  return (
    <svg
      width={size} height={size} viewBox="0 0 100 104" className={className} style={{ flex: 'none', ...style }}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
    >
      <defs><StoneDefs id={key} tier={tier} /></defs>
      {tier > 0 && <path d={outline} transform="translate(0 3)" fill={stone.edge} opacity={0.35} />}
      <path d={outline} fill={`url(#${key})`} stroke={stone.edge} strokeWidth={tier > 0 ? 2.6 : 2.2} strokeDasharray={tier > 0 ? undefined : '6 5'} />
      {tier === 1 && <Speckles id={id} cx={50} cy={45} rx={42} ry={40} count={12} color={stone.edge} />}
      {tier === 2 && <path d="M22 34c6-13 18-20 32-19" fill="none" stroke={token('surface')} strokeWidth={5} strokeLinecap="round" opacity={0.75} />}
      {tier === 3 && (
        <g fill="none" stroke={token('surface')} strokeLinecap="round" opacity={0.85}>
          <path d="M20 38c5-14 17-22 31-22" strokeWidth={4.5} />
          <path d="M80 56c-3 10-9 16-17 20" strokeWidth={3} />
          <path d="M79 22v10M74 27h10" strokeWidth={2.6} stroke={stone.edge} />
        </g>
      )}
      <text x={50} y={47} fontSize={36} textAnchor="middle" dominantBaseline="central" opacity={tier > 0 ? 1 : 0.55}>{icon}</text>
      {Array.from({ length: of }, (_, i) => {
        const x = 50 + (i - (of - 1) / 2) * 21;
        const on = i < tier;
        const look = STONE[(i + 1) as Tier];
        return (
          <path
            key={i} d={pebble(`${id}${i}`, x, 92, 9.5, 7.5)} fill={on ? look.fill : token('surface')}
            stroke={on ? look.edge : token('line-strong')} strokeWidth={2.2} strokeDasharray={on ? undefined : '3 3'}
          />
        );
      })}
    </svg>
  );
}

// ----- the cairn -----------------------------------------------------------------------------------------------

/** Rows from the ground up for 0 to 12 stones; more than that settle around the base. */
const ROWS: readonly (readonly number[])[] = [
  [], [1], [1, 1], [1, 1, 1], [2, 1, 1], [2, 2, 1], [3, 2, 1], [3, 2, 1, 1], [3, 2, 2, 1], [3, 3, 2, 1], [4, 3, 2, 1],
  [4, 3, 2, 1, 1], [4, 3, 2, 2, 1],
];
export interface CairnStone {
  id: string;
  tier: Tier;
}

/** Every raised stone, oldest at the bottom. */
export function Cairn({ stones, height = 150, className }: { stones: readonly CairnStone[]; height?: number; className?: string }) {
  const key = useId();
  const shown = stones.slice(-12);
  const extra = Math.min(6, stones.length - shown.length);
  const rows = ROWS[shown.length]!;
  const [GROUND, H] = [134, 21];
  const placed: { stone: CairnStone; x: number; y: number; rx: number }[] = [];
  let i = 0;
  rows.forEach((count, row) => {
    // A lone stone at the bottom is broad; everything gets a little smaller on the way up.
    const rx = (count === 1 ? 30 : 23) - row * 1.8;
    for (let c = 0; c < count; c++) {
      const stone = shown[i]!;
      const nudge = (seeded(fnv1a(`${stone.id}${stone.tier}`))() - 0.5) * 5;
      placed.push({ stone, x: 120 + (c - (count - 1) / 2) * rx * 1.86 + nudge, y: GROUND - H / 2 - row * (H - 2.5), rx });
      i += 1;
    }
  });
  const base = (rows[0] ?? 0) * 23 + 14;
  // A small cairn takes little room: the empty sky above it is cut away.
  const sky = Math.max(0, Math.min(GROUND - H * 2, ...placed.map((p) => p.y - H)) - 6);
  return (
    <svg viewBox={`0 ${n1(sky)} 240 ${n1(150 - sky)}`} height={n1(height * (1 - sky / 150))} className={className} aria-hidden="true" style={{ maxWidth: '100%' }}>
      <defs>{([1, 2, 3] as const).map((tier) => <StoneDefs key={tier} id={`${key}${tier}`} tier={tier} />)}</defs>
      <path d="M8 138c30-9 60-10 112-9s86 0 112 9c-30 7-76 9-112 9s-84-2-112-9Z" fill={mix(token('shell-soft'), 70, token('surface-2'))} />
      <path d="M14 146c14-5 22 3 36 0s22-5 36 0 22 3 36 0 22-5 36 0 22 3 36 0 18-4 30-1" fill="none" stroke={token('cove')} strokeWidth={2.4} strokeLinecap="round" opacity={0.5} />
      {Array.from({ length: extra }, (_, e) => {
        const side = e % 2 === 0 ? -1 : 1;
        const x = 120 + side * Math.min(104, base - 4 + Math.floor(e / 2) * 13);
        return <path key={`e${e}`} d={pebble(`extra${e}`, x, GROUND - 3, 9, 6)} fill={STONE[((e % 3) + 1) as Tier].fill} stroke={STONE[((e % 3) + 1) as Tier].edge} strokeWidth={1.4} />;
      })}
      {placed.length === 0 && <path d={pebble('first', 120, GROUND - 9, 28, 11)} fill="none" stroke={token('line-strong')} strokeWidth={2} strokeDasharray="6 5" />}
      <g key={stones.length} className="mk-wobble">
        {placed.map(({ stone, x, y, rx }) => (
          <g key={`${stone.id}${stone.tier}`}>
            <path d={pebble(`${stone.id}${stone.tier}`, x, y, rx, H / 2 + 1.5)} fill={`url(#${key}${stone.tier})`} stroke={STONE[stone.tier].edge} strokeWidth={1.8} />
            {stone.tier === 1
              ? <Speckles id={stone.id} cx={x} cy={y} rx={rx - 3} ry={H / 2 - 3} count={5} color={STONE[1].edge} />
              : <path d={`M${n1(x - rx * 0.55)} ${n1(y - 3)}q${n1(rx * 0.3)} -5 ${n1(rx * 0.7)} -4`} fill="none" stroke={token('surface')} strokeWidth={2.4} strokeLinecap="round" opacity={0.75} />}
          </g>
        ))}
      </g>
    </svg>
  );
}

// ----- shells --------------------------------------------------------------------------------------------------

export type ShellShape = 'scallop' | 'cockle' | 'clam' | 'mussel' | 'oyster' | 'wedge';
export type ShellHue = 'shell' | 'pearl' | 'cove' | 'accent' | 'play' | 'adventure' | 'together' | 'primary';
export interface ShellLook {
  shape: ShellShape;
  hue: ShellHue;
  ridges: number;
  extra?: 'freckles' | 'glow' | 'pearl' | 'stripes';
  /** Deeper colour. */
  dark?: boolean;
}

/** The shells of the Logbook's own shelves, by pair. */
const LOOKS: Readonly<Record<string, ShellLook>> = {
  'moon-scallop': { shape: 'scallop', hue: 'pearl', ridges: 7 },
  'kelp-cockle': { shape: 'cockle', hue: 'adventure', ridges: 9 },
  'lantern-clam': { shape: 'clam', hue: 'shell', ridges: 4, extra: 'glow' },
  'ribbon-tellin': { shape: 'wedge', hue: 'accent', ridges: 5, extra: 'stripes' },
  'freckled-mussel': { shape: 'mussel', hue: 'cove', ridges: 3, extra: 'freckles' },
  'storm-oyster': { shape: 'oyster', hue: 'primary', ridges: 4, extra: 'pearl' },
  'midnight-ark': { shape: 'cockle', hue: 'cove', ridges: 11, dark: true },
  'velvet-cockle': { shape: 'cockle', hue: 'together', ridges: 7 },
  'sugar-wedge': { shape: 'wedge', hue: 'pearl', ridges: 4 },
  'sunrise-scallop': { shape: 'scallop', hue: 'accent', ridges: 9, extra: 'glow' },
  'drum-clam': { shape: 'clam', hue: 'play', ridges: 6 },
  'windowpane-oyster': { shape: 'oyster', hue: 'cove', ridges: 3 },
};
export const lookOf = (item: Pick<SetItem, 'pair' | 'id'>): ShellLook | undefined =>
  item.id.startsWith('meta-keepsakes.') && item.pair ? LOOKS[item.pair] : undefined;

const HINGE: Point = [50, 86];
/** A fan: bumps along an arc around the hinge. */
function fan(ridges: number, radius: number, bump: number, spread: number): { outline: string; ribs: string } {
  const point = (i: number, r: number): Point => {
    const a = -Math.PI / 2 - spread / 2 + (i / ridges) * spread;
    return [HINGE[0] + Math.cos(a) * r * 0.7, HINGE[1] - 6 + Math.sin(a) * r];
  };
  let outline = `M${HINGE[0]} ${HINGE[1]}L${n1(point(0, radius)[0])} ${n1(point(0, radius)[1])}`;
  let ribs = '';
  for (let i = 0; i < ridges; i++) {
    const top = point(i + 0.5, radius + bump * 2);
    const end = point(i + 1, radius);
    outline += `Q${n1(top[0])} ${n1(top[1])} ${n1(end[0])} ${n1(end[1])}`;
    if (i > 0) ribs += `M${HINGE[0]} ${HINGE[1] - 4}L${n1(point(i, radius - 1)[0])} ${n1(point(i, radius - 1)[1])}`;
  }
  return { outline: `${outline}Z`, ribs };
}

function shapeOf({ shape, ridges }: ShellLook): { outline: string; ribs: string; ears?: string } {
  const each = (count: number, d: (i: number, f: number) => string): string =>
    Array.from({ length: count }, (_, i) => d(i, (i + 1) / (count + 1))).join('');
  switch (shape) {
    case 'scallop':
      return { ...fan(ridges, 66, 5, 2.35), ears: 'M50 78L31 78Q30 88 38 91L62 91Q70 88 69 78Z' };
    case 'cockle':
      return {
        outline: 'M50 12C78 10 93 30 91 52C89 74 70 90 50 90C30 90 11 74 9 52C7 30 22 10 50 12Z',
        ribs: each(ridges, (_, f) => `M50 88Q${n1(50 + (f - 0.5) * 100)} 62 ${n1(50 + (f - 0.5) * 76)} ${n1(13 + Math.abs(f - 0.5) * 30)}`),
      };
    case 'clam':
      return {
        outline: 'M50 24C76 22 95 38 95 55C95 73 74 82 50 82C26 82 5 73 5 55C5 38 24 22 50 24Z',
        ribs: each(ridges, (_, f) => `M${n1(50 - 43 * f)} ${n1(78 - 26 * f)}Q50 ${n1(76 - 66 * f)} ${n1(50 + 43 * f)} ${n1(78 - 26 * f)}`),
      };
    case 'mussel':
      return {
        outline: 'M50 6C60 6 76 28 76 56C76 80 64 94 50 94C36 94 24 80 24 56C24 28 40 6 50 6Z',
        ribs: each(ridges, (_, f) => `M50 ${n1(10 + 6 * f)}C${n1(50 + 24 * f)} 34 ${n1(50 + 24 * f)} 74 50 ${n1(92 - 20 * (1 - f))}C${n1(50 - 24 * f)} 74 ${n1(50 - 24 * f)} 34 50 ${n1(10 + 6 * f)}`),
      };
    case 'oyster':
      return {
        outline: 'M48 8C60 5 70 13 78 22C89 30 95 44 90 56C93 70 80 84 66 88C54 96 40 93 30 87C15 82 6 68 10 55C4 42 13 28 24 22C30 12 40 11 48 8Z',
        ribs: each(ridges, (_, f) => {
          const r = 1 - f * 0.82;
          return `M${n1(50 - 38 * r)} ${n1(54 + 4 * r)}Q${n1(50 - 36 * r)} ${n1(52 - 38 * r)} 50 ${n1(52 - 38 * r)}T${n1(50 + 38 * r)} ${n1(52 - 4 * r)}`;
        }),
      };
    case 'wedge':
      return {
        outline: 'M50 10C58 10 64 18 70 30L91 72C95 82 88 88 78 88L22 88C12 88 5 82 9 72L30 30C36 18 42 10 50 10Z',
        ribs: each(ridges, (_, f) => `M${n1(50 - 40 * f)} ${n1(12 + 70 * f)}Q50 ${n1(20 + 80 * f)} ${n1(50 + 40 * f)} ${n1(12 + 70 * f)}`),
      };
  }
}

/** The line both halves share: a small wave, so they visibly fit. */
const SEAM: readonly Point[] = [[50, -4], [50, 12], [55, 20], [46, 32], [54, 44], [46, 56], [54, 68], [47, 80], [50, 90], [50, 104]];
const seamPath = (side: 'left' | 'right'): string => {
  const x = side === 'left' ? -4 : 104;
  return `M${x} -4${SEAM.map(([a, b]) => `L${a} ${b}`).join('')}L${x} 104Z`;
};
const SEAM_LINE = `M${SEAM.map(([x, y]) => `${x} ${y}`).join('L')}`;

/** Clips anything drawn on a 100 × 100 field to one half, with the broken edge drawn in. */
function Half({ side, outline, edge, children }: { side: 'left' | 'right'; outline?: string; edge: string; children: ReactNode }) {
  const key = useId();
  return (
    <>
      <defs>
        <clipPath id={`${key}h`}><path d={seamPath(side)} /></clipPath>
        {outline && <clipPath id={`${key}o`}><path d={outline} /></clipPath>}
      </defs>
      <g clipPath={`url(#${key}h)`}>{children}</g>
      {outline && <path d={SEAM_LINE} fill="none" stroke={edge} strokeWidth={2.6} strokeLinejoin="round" clipPath={`url(#${key}o)`} />}
    </>
  );
}

export interface ShellArtProps extends ShellLook {
  size?: number;
  half?: 'left' | 'right';
  /** An empty place: outline only. */
  ghost?: boolean;
  /** Seed for freckles. */
  seed?: string;
  className?: string;
}

export function ShellArt({ size = 72, half, ghost, seed = '', className, ...look }: ShellArtProps) {
  const key = useId();
  const { outline, ribs, ears } = shapeOf(look);
  const hue = token(look.hue);
  const soft = token(`${look.hue}-soft`);
  const fill = mix(hue, look.dark ? 62 : 36, soft);
  const light = mix(soft, 60, token('surface'));
  const edge = mix(hue, 88, token('ink'));
  const body = ghost ? (
    <path d={outline} fill={token('surface-2')} stroke={token('line-strong')} strokeWidth={2.4} strokeDasharray="5 5" />
  ) : (
    <>
      {ears && <path d={ears} fill={fill} stroke={edge} strokeWidth={2.4} strokeLinejoin="round" />}
      <path d={outline} fill={`url(#${key}g)`} stroke={edge} strokeWidth={2.6} strokeLinejoin="round" />
      <path d={ribs} fill="none" stroke={look.extra === 'stripes' ? hue : edge} strokeWidth={look.extra === 'stripes' ? 5 : 2} strokeLinecap="round" opacity={look.extra === 'stripes' ? 0.55 : 0.5} />
      {look.extra === 'freckles' && <Speckles id={seed || look.shape} cx={50} cy={54} rx={26} ry={42} count={22} color={token('ink')} />}
      {look.extra === 'pearl' && <circle cx={50} cy={62} r={9.5} fill={token('pearl-soft')} stroke={token('pearl')} strokeWidth={2} />}
      {look.extra === 'glow' && <path d={outline} transform="translate(9 9.6) scale(0.82)" fill="none" stroke={token('select')} strokeWidth={4} opacity={0.6} />}
      <path d="M27 40Q31 26 43 21" fill="none" stroke={token('surface')} strokeWidth={4} strokeLinecap="round" opacity={0.65} />
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true" style={{ flex: 'none' }}>
      <defs>
        <radialGradient id={`${key}g`} cx="42%" cy="22%" r="90%">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={fill} />
        </radialGradient>
      </defs>
      {half ? <Half side={half} outline={outline} edge={ghost ? token('line-strong') : edge}>{body}</Half> : body}
    </svg>
  );
}

const DISC = 'M50 5A45 45 0 1 1 49.9 5Z';
/** Any item of any domain: its own shell, or its emoji on a round tile. Halves are cut along the same seam. */
export function ItemArt({ item, size = 72, ghost, whole, className }: { item: SetItem; size?: number; ghost?: boolean; whole?: boolean; className?: string }) {
  const look = lookOf(item);
  const half = whole ? undefined : item.half;
  if (look) {
    return (
      <ShellArt
        {...look} size={size} seed={item.pair ?? item.id} {...(half ? { half } : {})} {...(ghost ? { ghost } : {})}
        {...(className ? { className } : {})}
      />
    );
  }
  const body = (
    <>
      <path
        d={DISC} fill={ghost ? token('surface-2') : token('tone-soft')} stroke={ghost ? token('line-strong') : token('tone')}
        strokeWidth={2.4} strokeDasharray={ghost ? '5 5' : undefined}
      />
      <text x={50} y={53} fontSize={ghost ? 40 : 50} textAnchor="middle" dominantBaseline="central" fill={token('ink-3')} fontWeight={800}>
        {ghost ? (half ? '' : '?') : item.icon}
      </text>
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true" style={{ flex: 'none' }}>
      {half ? <Half side={half} outline={DISC} edge={ghost ? token('line-strong') : token('tone')}>{body}</Half> : body}
    </svg>
  );
}

/** Eight sparkles that open once around a fresh join. */
export function Sparkles({ size }: { size: number }) {
  return (
    <svg className="mk-sparkles" width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 45})`} d="M0 -46l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4Z" fill={i % 2 ? token('shell') : token('pearl')} />
      ))}
    </svg>
  );
}
