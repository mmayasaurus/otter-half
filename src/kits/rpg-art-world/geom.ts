// Pure geometry: paths, scatter, the island layout. No clock, no Math.random, no trigonometry.
import { hash32, stream } from '@/kits/rpg-engine';
import type { Id } from '@/kits/rpg-engine';
import type { RegionId } from './types';

export const clamp = (v: number, lo: number, hi: number): number => (v > lo ? (v < hi ? v : hi) : lo);
/** Rounded, clamped, and safe for NaN. */
export const clampInt = (v: number | undefined, lo: number, hi: number, fallback = lo): number =>
  (typeof v === 'number' && !Number.isNaN(v) ? clamp(Math.floor(v), lo, hi) : fallback);
export const r1 = (v: number): number => Math.round(v * 10) / 10;

// ---- paths
export interface ParsedPath { cmds: string[]; nums: number[] }

export function parsePath(d: string): ParsedPath {
  const cmds: string[] = [];
  const nums: number[] = [];
  for (const m of d.matchAll(/([a-zA-Z])|(-?\d*\.?\d+)/g)) {
    if (m[1]) cmds.push(m[1] + '#');
    else {
      nums.push(Number(m[2]));
      cmds[cmds.length - 1] += '.';
    }
  }
  return { cmds, nums };
}

/** The inverse of parsePath: one space between numbers, one before each following command. */
export function formatPath({ cmds, nums }: ParsedPath): string {
  let i = 0;
  return cmds.map((c) => {
    const [letter = '', dots = ''] = c.split('#');
    const part = letter + nums.slice(i, i + dots.length).map(r1).join(' ');
    i += dots.length;
    return part;
  }).join(' ');
}

/** Blends two paths with the same command structure; t from 0 to 1. */
export function lerpPath(a: string, b: string, t: number): string {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const pa = parsePath(a);
  const pb = parsePath(b);
  if (pa.cmds.join() !== pb.cmds.join()) throw new Error('lerpPath needs two paths with the same commands');
  return formatPath({ cmds: pa.cmds, nums: pa.nums.map((n, i) => n + (pb.nums[i]! - n) * t) });
}

/** A point on an 'M x y C …' path, t from 0 to 1 over all its curves. */
export function pointOnCubic(d: string, t: number): [number, number] {
  const { nums } = parsePath(d);
  const curves = (nums.length - 2) / 6;
  const at = clamp(t, 0, 1) * curves;
  const i = Math.min(Math.floor(at), curves - 1);
  const u = at - i;
  const p = nums.slice(i * 6, i * 6 + 8);
  const w = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
  const axis = (o: 0 | 1): number => r1(w.reduce((sum, k, n) => sum + k * p[n * 2 + o]!, 0));
  return [axis(0), axis(1)];
}

// ---- the top-knot
export type KnotStage = 0 | 1 | 2 | 3;
/** How tight a knot of line is, from the share of Tangle left: 3 tight (67..100) down to 0 undone (0). */
export function knotStage(tangle: number): KnotStage {
  const t = Number.isNaN(tangle) ? 100 : clamp(tangle, 0, 100);
  if (t >= 67) return 3;
  if (t >= 34) return 2;
  return t > 0 ? 1 : 0;
}

// ---- islands and lines
const D = 0.7071;
const COMPASS: readonly (readonly [number, number])[] = [[0, -1], [D, -D], [1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D]];

/** A soft eight-point island outline, the same on every phone for the same id. */
export function blobPath(id: string, cx: number, cy: number, r: number): string {
  const pts = COMPASS.map(([x, y], i) => {
    const k = (r * (86 + (hash32(`${id}:${i}`) % 27))) / 100;
    return [cx + x * k, cy + y * k] as const;
  });
  const mid = (i: number): string => {
    const p = pts[i % 8]!;
    const q = pts[(i + 1) % 8]!;
    return `${r1((p[0] + q[0]) / 2)} ${r1((p[1] + q[1]) / 2)}`;
  };
  return `M${mid(7)} ${pts.map((p, i) => `Q${r1(p[0])} ${r1(p[1])} ${mid(i)}`).join(' ')}Z`;
}

export const SAG_SLACK = 14;
export const SAG_SNUG = 5;
export interface Spot { x: number; y: number; r: number }

/** The line between two island edges. Sag pushes the control point straight down. */
export function lineCurve(from: Spot, to: Spot, sag: number): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const x1 = from.x + (dx / len) * from.r;
  const y1 = from.y + (dy / len) * from.r;
  const x2 = to.x - (dx / len) * to.r;
  const y2 = to.y - (dy / len) * to.r;
  return `M${r1(x1)} ${r1(y1)} Q${r1((x1 + x2) / 2)} ${r1((y1 + y2) / 2 + sag)} ${r1(x2)} ${r1(y2)}`;
}

export const WORLD_LAYOUT: Record<RegionId, Spot> = {
  'pebble-harbor': { x: 84, y: 410, r: 26 },
  'greenhush': { x: 196, y: 402, r: 22 },
  'the-mutterings': { x: 292, y: 356, r: 22 },
  'tin-whistle-cliffs': { x: 226, y: 296, r: 22 },
  'ledger-shoals': { x: 112, y: 312, r: 22 },
  'emberglass-springs': { x: 60, y: 240, r: 22 },
  'the-becalm': { x: 150, y: 206, r: 22 },
  'winterline': { x: 262, y: 222, r: 22 },
  'belowdecks': { x: 310, y: 160, r: 22 },
  'the-first-mooring': { x: 190, y: 138, r: 24 },
};
/** Story order, chapter 0 to 9. */
export const REGION_IDS = Object.keys(WORLD_LAYOUT) as RegionId[];
export const isRegion = (id: Id): id is RegionId => Object.hasOwn(WORLD_LAYOUT, id);

/** Line i is lit by chapter i (0 to 8). */
export const MAIN_LINES: readonly { index: number; from: RegionId; to: RegionId }[] =
  REGION_IDS.slice(0, 9).map((from, index) => ({ index, from, to: REGION_IDS[index + 1]! }));

const STAR_SLOTS: readonly (readonly [number, number])[] = [
  [60, 14], [180, 14], [300, 14], [120, 38], [240, 38], [60, 62], [180, 62], [300, 62], [120, 86], [240, 86],
];
/** Ten fixed places in the sky, one per chapter. */
export function starSlot(chapterIndex: number): { x: number; y: number } {
  const i = Number.isFinite(chapterIndex) ? ((Math.floor(chapterIndex) % 10) + 10) % 10 : 0;
  const [x, y] = STAR_SLOTS[i]!;
  return { x, y };
}

// ---- scatter
export interface Box { x: number; y: number; w: number; h: number }
export interface ScatterSpot { x: number; y: number; step: 0 | 1 | 2; rot: number }

/** Seeded, evenly spaced positions that stay out of the given boxes. */
export function scatter(o: { key: string; count: number; area: Box; avoid?: readonly Box[]; gap?: number }): ScatterSpot[] {
  const next = stream('rpg-art-world', o.key);
  const gap = o.gap ?? 18;
  const out: ScatterSpot[] = [];
  for (let tries = 0; out.length < o.count && tries < 4000; tries++) {
    const x = o.area.x + (next() % (o.area.w + 1));
    const y = o.area.y + (next() % (o.area.h + 1));
    const step = (next() % 3) as 0 | 1 | 2;
    const rot = (next() % 41) - 20;
    if (o.avoid?.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) continue;
    if (out.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < gap * gap)) continue;
    out.push({ x, y, step, rot });
  }
  return out;
}

/** A loop's phase offset in ms, so identical neighbours never move in step. */
export const phaseOf = (seed: string, period: number): number => -(hash32(seed) % period);
