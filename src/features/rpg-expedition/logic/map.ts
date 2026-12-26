// The chart: where things sit, how far it can be read, and what each stop is called in full.
import { revealedRows } from '@/kits/rpg-engine';
import type { ExpeditionMap, Id, MapNode } from '@/kits/rpg-engine';
import type { ExpeditionDoc } from '@/kits/rpg-save';

export const ROW_H = 96;
export const ROW_0 = 56;
const HEADROOM = 24;
export const NODE = 56;
export const CHART_MAX = 430;
/** Lane centers, percent of the chart's width. */
export const LANE_X = [23, 50, 77] as const;

type Where = Pick<ExpeditionDoc, 'map' | 'at' | 'path'>;

export const rowsOf = (map: ExpeditionMap): number => map.nodes.reduce((m, n) => Math.max(m, n.row), 0) + 1;
export const nodeOf = (map: ExpeditionMap, id: string | null | undefined): MapNode | undefined =>
  (id ? map.nodes.find((n) => n.id === id) : undefined);
export const chartHeight = (rows: number): number => rows * ROW_H + ROW_0 + HEADROOM;
/** Distance of a row's node center from the bottom of the chart. */
export const rowUp = (row: number): number => ROW_0 + row * ROW_H + NODE / 2;
/** 0 at the trailhead, then the row we stand on. */
export const rowNow = (e: Where): number => nodeOf(e.map, e.at)?.row ?? 0;

export interface Point { x: number; up: number }
export const pointOf = (n: Pick<MapNode, 'lane' | 'row'>): Point => ({ x: LANE_X[n.lane], up: rowUp(n.row) });

/** Where the party stands before its first stop: beside the lane the trail starts in, so no name is covered. */
export function trailhead(map: ExpeditionMap): Point {
  const lanes = map.start.map((id) => nodeOf(map, id)?.lane);
  const free = ([0, 2, 1] as const).find((l) => !lanes.includes(l)) ?? 0;
  return { x: LANE_X[free], up: 30 };
}

/** A soft rope from one point up to another, in a box `height` tall and 100 wide. */
export function ropePath(from: Point, to: Point, height: number): string {
  const [y0, y1] = [height - from.up, height - to.up];
  const half = (y0 - y1) / 2;
  return `M${from.x} ${y0}C${from.x} ${y0 - half} ${to.x} ${y1 + half} ${to.x} ${y1}`;
}

export interface Rope { key: string; from: string | null; to: string; d: string; look: 'traveled' | 'open' | 'ahead' }
export function ropesOf(e: Where & Pick<ExpeditionDoc, 'status'>): Rope[] {
  const height = chartHeight(rowsOf(e.map));
  const walked = new Set(e.path.map((id, i) => `${e.path[i - 1] ?? 'start'}>${id}`));
  const here = e.at ?? 'start';
  const rope = (from: string | null, a: Point, to: MapNode): Rope => {
    const key = `${from ?? 'start'}>${to.id}`;
    const look = walked.has(key) ? 'traveled' : e.status === 'active' && (from ?? 'start') === here ? 'open' : 'ahead';
    return { key, from, to: to.id, d: ropePath(a, pointOf(to), height), look };
  };
  const byId = new Map(e.map.nodes.map((n) => [n.id, n]));
  const next = (ids: readonly string[]): MapNode[] => ids.flatMap((id) => byId.get(id) ?? []);
  const all = [
    ...next(e.map.start).map((n) => rope(null, trailhead(e.map), n)),
    ...e.map.nodes.flatMap((n) => next(n.next).map((to) => rope(n.id, pointOf(n), to))),
  ];
  const order = { ahead: 0, open: 1, traveled: 2 };
  return all.sort((a, b) => order[a.look] - order[b.look]);
}

export interface ReadInput { chartLevel: number; buffs: readonly Id[]; conditionReveal?: number; seenTo?: number }
/** The highest row the chart shows. It never shrinks inside one expedition: `seenTo` is the best so far. */
export function revealedTo(e: Where, o: ReadInput): number {
  const last = rowsOf(e.map) - 1;
  const now = revealedRows(rowNow(e), o.chartLevel) + (o.buffs.includes('scouted') ? 2 : 0) + (o.conditionReveal ?? 0);
  return Math.min(last, Math.max(0, now, o.seenTo ?? 0));
}
export const visible = (n: MapNode, e: Where, upTo: number): boolean =>
  n.row <= upTo || n.kind === 'camp' || n.id === e.map.finale || e.path.includes(n.id);

/** What this module takes for granted about a map, checked in dev and in tests. [] is a good map. */
export function assertDrawable(map: ExpeditionMap): string[] {
  const out: string[] = [];
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  if (byId.size !== map.nodes.length) out.push('two nodes share an id');
  if (!map.start.length) out.push('nowhere to start');
  if (!byId.has(map.finale)) out.push('no finale');
  const seats = new Set<string>();
  for (const n of map.nodes) {
    if (![0, 1, 2].includes(n.lane)) out.push(`${n.id}: lane ${n.lane}`);
    const seat = `${n.row}/${n.lane}`;
    if (seats.has(seat)) out.push(`${n.id}: two nodes on row ${n.row}, lane ${n.lane}`);
    seats.add(seat);
    for (const id of n.next) {
      const to = byId.get(id);
      if (!to) out.push(`${n.id}: leads to ${id}, which is not there`);
      else if (to.row !== n.row + 1) out.push(`${n.id}: skips from row ${n.row} to ${to.row}`);
    }
    if (n.id !== map.finale && !n.next.length) out.push(`${n.id}: a dead end`);
  }
  const edges = map.nodes.flatMap((n) => n.next.flatMap((id) => {
    const to = byId.get(id);
    return to ? [{ row: n.row, a: n.lane, b: to.lane, key: `${n.id}>${id}` }] : [];
  }));
  for (const [i, p] of edges.entries()) {
    for (const q of edges.slice(i + 1)) {
      if (p.row === q.row && (p.a - q.a) * (p.b - q.b) < 0) out.push(`${p.key} crosses ${q.key}`);
    }
  }
  return out;
}

/** Where the pair is drawn. After a regroup that is the last Kettle stop passed, or null for the trailhead. */
export function markerNode(e: Where, regrouped: boolean): string | null {
  if (!regrouped) return e.at ?? null;
  const camps = e.path.filter((id) => nodeOf(e.map, id)?.kind === 'camp');
  return camps.at(-1) ?? null;
}

/** DOM order: from the row we stand on upward, then the rows already passed. */
export function readingOrder(map: ExpeditionMap, from: number): MapNode[] {
  const key = (n: MapNode): number => (n.row >= from ? n.row : n.row + 1000);
  return [...map.nodes].sort((a, b) => key(a) - key(b) || a.lane - b.lane);
}

/** What a region calls its lanes, left to right. A lane nobody named is undefined; [] when none is. */
export function laneLabels(map: ExpeditionMap): (string | undefined)[] {
  const names = ([0, 1, 2] as const).map((lane) => map.nodes.filter((n) => n.lane === lane)
    .flatMap((n) => n.tags ?? []).find((t) => t !== 'together' && !t.includes(':'))?.replaceAll('-', ' '));
  return names.some(Boolean) ? names : [];
}
