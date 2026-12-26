// The tale as a chart: its start, stops and endings, with ordinary pages folded into the lines (spec 3.9 and 11.1).
import { nodeOf, stopKind } from './walk';
import type { StopKind, Tale, TaleEnding, TaleNode } from '../types';

export interface MapPoint {
  id: string;
  kind: 'start' | StopKind | 'ending';
  row: number;
  x: number;
  y: number;
  ending?: TaleEnding;
}

export interface MapEdge {
  /** `<from>><first page after it>`: unique, and the same two ids stand next to each other in a path that took it. */
  key: string;
  from: string;
  to: string;
  third: boolean;
  /** Cubic curve. */
  d: string;
}

export interface TaleMap {
  points: MapPoint[];
  edges: MapEdge[];
  width: number;
  height: number;
}

const WIDTH = 320;
const ROW = 56;
const PAD = 30;

const isKept = (tale: Tale, node: TaleNode): boolean => node.id === tale.start || stopKind(node) !== null || node.ending !== undefined;

interface Line { from: string; first: string; to: string; third: boolean }

function linesFrom(tale: Tale, node: TaleNode): Line[] {
  const first = node.next ? [{ id: node.next, third: false }] : [
    ...(node.choices ?? []).map((c) => ({ id: c.to, third: false })),
    ...(node.compromise ? [{ id: node.compromise.to, third: true }] : []),
  ];
  return first.map(({ id, third }) => {
    let at = nodeOf(tale, id);
    while (!isKept(tale, at) && at.next) at = nodeOf(tale, at.next);
    return { from: node.id, first: id, to: at.id, third };
  });
}

const maps = new WeakMap<Tale, TaleMap>();

export function mapOf(tale: Tale): TaleMap {
  const known = maps.get(tale);
  if (known) return known;
  const kept = tale.nodes.filter((n) => isKept(tale, n));
  const lines = kept.flatMap((n) => linesFrom(tale, n));

  const row = new Map<string, number>();
  const rowOf = (id: string): number => {
    const seen = row.get(id);
    if (seen !== undefined) return seen;
    const parents = lines.filter((l) => l.to === id);
    const value = parents.length ? 1 + Math.max(...parents.map((l) => rowOf(l.from))) : 0;
    row.set(id, value);
    return value;
  };
  kept.forEach((n) => rowOf(n.id));
  // Endings share the last row, whichever way was shorter.
  const last = Math.max(...row.values());
  for (const n of kept) if (n.ending) row.set(n.id, last);

  const x = new Map<string, number>();
  for (let r = 0; r <= last; r++) {
    const mean = (id: string): number => {
      const xs = lines.filter((l) => l.to === id).map((l) => x.get(l.from) ?? WIDTH / 2);
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : WIDTH / 2;
    };
    const here = kept.filter((n) => row.get(n.id) === r).map((n) => ({ id: n.id, m: mean(n.id) }));
    here.sort((p, q) => p.m - q.m || (p.id < q.id ? -1 : 1));
    here.forEach((p, i) => x.set(p.id, Math.round((WIDTH * (i + 0.5)) / here.length)));
  }

  const at = (id: string): { x: number; y: number } => ({ x: x.get(id) as number, y: PAD + (row.get(id) as number) * ROW });
  const points = kept.map((n): MapPoint => ({
    id: n.id, row: row.get(n.id) as number, ...at(n.id),
    kind: n.ending ? 'ending' : stopKind(n) ?? 'start', ...(n.ending ? { ending: n.ending } : {}),
  }));
  const edges = lines.map((l): MapEdge => {
    const twins = lines.filter((o) => o.from === l.from && o.to === l.to);
    // Two options that lead to the same bend run side by side instead of on top of each other.
    const bow = (twins.indexOf(l) - (twins.length - 1) / 2) * 44;
    const p = at(l.from);
    const q = at(l.to);
    const mid = (q.y - p.y) / 2;
    return { key: `${l.from}>${l.first}`, from: l.from, to: l.to, third: l.third,
      d: `M${p.x} ${p.y} C${p.x + bow} ${p.y + mid} ${q.x + bow} ${q.y - mid} ${q.x} ${q.y}` };
  });
  const map: TaleMap = { points, edges, width: WIDTH, height: PAD * 2 + last * ROW };
  maps.set(tale, map);
  return map;
}

/** Keys of the edges a path went along. */
export function edgesOf(map: TaleMap, path: readonly string[]): Set<string> {
  const pairs = new Set(path.slice(1).map((id, i) => `${path[i]}>${id}`));
  return new Set(map.edges.filter((e) => pairs.has(e.key)).map((e) => e.key));
}

export interface Chart {
  /** Edges followed in any finished run. */
  followed: Set<string>;
  visited: Set<string>;
  endings: Set<string>;
  /** Different ways taken. */
  streams: number;
  /** A fork you know has a stream you only find by disagreeing, and you have not found it. */
  hiddenStream: boolean;
  allFound: boolean;
}

export function chartOf(tale: Tale, runs: readonly { path: string[]; endingId: string }[]): Chart {
  const map = mapOf(tale);
  const followed = new Set(runs.flatMap((r) => [...edgesOf(map, r.path)]));
  const visited = new Set(runs.flatMap((r) => r.path));
  const endings = new Set(runs.map((r) => r.endingId));
  const all = map.points.filter((p) => p.ending);
  return {
    followed, visited, endings,
    streams: new Set(runs.map((r) => r.path.join('>'))).size,
    hiddenStream: map.edges.some((e) => e.third && visited.has(e.from) && !followed.has(e.key)),
    allFound: all.every((p) => endings.has(p.ending?.id as string)),
  };
}
