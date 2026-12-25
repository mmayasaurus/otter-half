// The shoreline: one shell per day you both dipped, laid out the same way on both phones (spec 4.4). Pure.
import { SHELL_FOR_GAME, type ShellShape } from '../content/shellMap';
import { isDayKey, monthOf } from './dayMath';
import { rng, seedFrom } from './seed';

export type { ShellShape };

export interface ShoreDay {
  raftDay: string;
  gameId: string;
}

export interface ShellSpot {
  raftDay: string;
  gameId: string;
  shape: ShellShape;
  /** 1-based position in the whole beach, oldest = 1. */
  index: number;
  /** Set when `index` is a milestone value. */
  milestone?: number;
  /** 0..1 across the strip. */
  x: number;
  /** px from the top of the month strip. */
  y: number;
  /** Degrees, -24..24. */
  rot: number;
  /** 0.86..1.14 */
  scale: number;
  /** Maps to the shell, accent-soft, pearl-soft and primary-soft tokens. */
  tone: 0 | 1 | 2 | 3;
}

export interface MonthStrip {
  /** 'YYYY-MM' */
  month: string;
  count: number;
  height: number;
  spots: ShellSpot[];
}

export const SHORE_MILESTONES = [10, 25, 50, 100, 200, 365, 500, 730, 1000] as const;
const MILESTONE_SET: ReadonlySet<number> = new Set(SHORE_MILESTONES);
const WAVE = [0, 8, 14, 8, 0, -6] as const;
const ROW_HEIGHT = 56;

/** Rule 1: valid keys only, first entry per day wins, oldest first. */
export function cleanDays(days: readonly ShoreDay[]): ShoreDay[] {
  const seen = new Set<string>();
  const out: ShoreDay[] = [];
  for (const d of days) {
    if (!d || !isDayKey(d.raftDay) || seen.has(d.raftDay)) continue;
    seen.add(d.raftDay);
    out.push({ raftDay: d.raftDay, gameId: String(d.gameId ?? '') });
  }
  return out.sort((a, b) => (a.raftDay < b.raftDay ? -1 : a.raftDay > b.raftDay ? 1 : 0));
}

interface Jitter { jx: number; jy: number; rot: number; scale: number; tone: 0 | 1 | 2 | 3 }

/** Rule 5: the per-day jitter, drawn in a fixed order from a generator seeded by the day alone. */
function jitterFor(raftDay: string): Jitter {
  const h = rng(seedFrom('shore', raftDay));
  const jx = h.next();
  const jy = h.next();
  const jr = h.next();
  const js = h.next();
  const jt = h.int(0, 3) as 0 | 1 | 2 | 3;
  return { jx, jy, rot: (jr - 0.5) * 48, scale: 0.86 + js * 0.28, tone: jt };
}

function shapeFor(gameId: string): ShellShape {
  return Object.prototype.hasOwnProperty.call(SHELL_FOR_GAME, gameId) ? SHELL_FOR_GAME[gameId]! : 'cockle';
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function milestoneOf(index: number): number | undefined {
  return MILESTONE_SET.has(index) ? index : undefined;
}

/** The whole beach: month strips, newest month first; inside a strip the spots stay oldest first and snake. */
export function layoutShoreline(days: readonly ShoreDay[], perRow = 6): MonthStrip[] {
  const cols = Math.max(1, Math.floor(perRow));
  const sorted = cleanDays(days);
  const strips: MonthStrip[] = [];
  let current: MonthStrip | undefined;
  sorted.forEach((d, n) => {
    const month = monthOf(d.raftDay);
    if (!current || current.month !== month) {
      current = { month, count: 0, height: 0, spots: [] };
      strips.push(current);
    }
    const i = current.spots.length;
    const r = Math.floor(i / cols);
    const s = i % cols;
    const col = r % 2 === 1 ? cols - 1 - s : s;
    const j = jitterFor(d.raftDay);
    const index = n + 1;
    const spot: ShellSpot = {
      raftDay: d.raftDay,
      gameId: d.gameId,
      shape: shapeFor(d.gameId),
      index,
      x: clamp((col + 0.5) / cols + (j.jx - 0.5) * 0.08, 0.06, 0.94),
      y: 20 + r * ROW_HEIGHT + WAVE[col % 6]! + (j.jy - 0.5) * 12,
      rot: j.rot,
      scale: j.scale,
      tone: j.tone,
    };
    const milestone = milestoneOf(index);
    if (milestone !== undefined) spot.milestone = milestone;
    current.spots.push(spot);
  });
  for (const strip of strips) {
    strip.count = strip.spots.length;
    strip.height = 40 + (Math.floor((strip.count - 1) / cols) + 1) * ROW_HEIGHT;
  }
  return strips.reverse();
}

/** The newest `count` days on one wavy row (oldest left), keeping each shell's real index and milestone. */
export function stripPreview(days: readonly ShoreDay[], count = 14): ShellSpot[] {
  const sorted = cleanDays(days);
  const take = Math.max(0, Math.floor(count));
  const start = Math.max(0, sorted.length - take);
  const shown = sorted.slice(start);
  const n = shown.length;
  return shown.map((d, i) => {
    const j = jitterFor(d.raftDay);
    const index = start + i + 1;
    const spot: ShellSpot = {
      raftDay: d.raftDay,
      gameId: d.gameId,
      shape: shapeFor(d.gameId),
      index,
      x: (i + 0.5) / n,
      y: 20 + WAVE[i % 6]!,
      rot: j.rot,
      scale: j.scale,
      tone: j.tone,
    };
    const milestone = milestoneOf(index);
    if (milestone !== undefined) spot.milestone = milestone;
    return spot;
  });
}

/** The milestone values a beach of `count` shells has reached, ascending. */
export function milestonesReached(count: number): number[] {
  return SHORE_MILESTONES.filter((m) => count >= m);
}

/** Pearls for reaching a milestone: 3 at 100 and at 365, otherwise 1. */
export function milestonePearls(milestone: number): number {
  return milestone === 100 || milestone === 365 ? 3 : 1;
}

/** "1 day you both dipped" / "43 days you both dipped". */
export function shoreCountLabel(n: number): string {
  return n === 1 ? '1 day you both dipped' : `${n} days you both dipped`;
}
