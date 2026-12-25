// The colours and outlines of sea glass (spec 6.5, 11.2). Pigment for drawn art; interface chrome uses tokens.
import { rng } from '@/core/gamekit';
import type { CareCurrent } from '@/kits/us-common-kit';

export type PlainTone = 'plain-frost' | 'plain-mint' | 'plain-smoke';
export type GlassTone = CareCurrent | PlainTone;
export type Oklch = readonly [l: number, c: number, h: number];

export const TONES: Record<GlassTone, Oklch> = {
  noticed: [0.82, 0.09, 165],
  told: [0.78, 0.1, 215],
  held: [0.78, 0.11, 5],
  carried: [0.78, 0.13, 70],
  chosen: [0.62, 0.15, 262],
  surprised: [0.74, 0.15, 35],
  cheered: [0.88, 0.14, 98],
  'played-with': [0.82, 0.16, 128],
  steadied: [0.58, 0.09, 190],
  'given-room': [0.78, 0.09, 305],
  'plain-frost': [0.93, 0.02, 200],
  'plain-mint': [0.9, 0.04, 160],
  'plain-smoke': [0.8, 0.02, 250],
};
export const PLAIN: readonly PlainTone[] = ['plain-frost', 'plain-mint', 'plain-smoke'];

export const plainTone = (id: string): PlainTone => PLAIN[rng(`tone:${id}`).int(0, 2)];

/** Colour only ever comes from the care current, and only once a piece is face-up. */
export const toneOf = (piece: { id: string; current?: CareCurrent }): GlassTone =>
  piece.current && piece.current in TONES ? piece.current : plainTone(piece.id);

const css = ([l, c, h]: Oklch): string => `oklch(${l.toFixed(2)} ${c.toFixed(2)} ${h})`;

/** One tone in one theme. Night Cove glass is a little deeper and a little richer. */
export function cssColor(tone: GlassTone, theme: 'light' | 'dark'): string {
  const [l, c, h] = TONES[tone];
  return css(theme === 'dark' ? [l - 0.08, c + 0.01, h] : [l, c, h]);
}

/** Both themes in one value, following the page's `color-scheme`. */
export const glassFill = (tone: GlassTone): string => `light-dark(${cssColor(tone, 'light')}, ${cssColor(tone, 'dark')})`;

export type Point = readonly [x: number, y: number];

const CORNERS = 6;

/** Six tumbled corners on a circle of radius 1 around 0,0. */
export function glassPoints(seed: string): Point[] {
  const dice = rng(`glass:${seed}`);
  return Array.from({ length: CORNERS }, (_, i) => {
    const r = dice.range(0.72, 1);
    const a = (i / CORNERS) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
}

const n2 = (n: number): string => String(Math.round(n * 100) / 100);

/** The outline as an SVG path: quadratic curves through the midpoints of the edges, so no corner is sharp. */
export function glassPath(seed: string, radius: number): string {
  const p = glassPoints(seed).map(([x, y]) => [x * radius, y * radius] as const);
  const mid = (i: number): Point => {
    const a = p[i % CORNERS];
    const b = p[(i + 1) % CORNERS];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const start = mid(CORNERS - 1);
  let d = `M${n2(start[0])} ${n2(start[1])}`;
  for (let i = 0; i < CORNERS; i++) {
    const to = mid(i);
    d += `Q${n2(p[i][0])} ${n2(p[i][1])} ${n2(to[0])} ${n2(to[1])}`;
  }
  return `${d}Z`;
}
