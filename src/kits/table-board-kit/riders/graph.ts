// R3: boards given as nodes and links (morris, race loops). Spec 4.4.
import type { CellId, Geometry } from '../types';

export function graphBoard(
  nodes: { x: number; y: number; r?: number; label?: string }[],
  links: [number, number][],
  o: { kind?: 'graph' | 'track'; width?: number; height?: number } = {},
): Geometry {
  const near = nodes.map((): Set<CellId> => new Set());
  for (const [a, b] of links) {
    const from = near[a];
    const to = near[b];
    if (!from || !to || a === b) throw new RangeError(`graphBoard: link ${a}–${b} must join two different nodes that exist`);
    from.add(b);
    to.add(a);
  }
  const sorted = near.map((s) => [...s].sort((a, b) => a - b));
  const at = (i: number): { x: number; y: number } => nodes[i] as { x: number; y: number };
  const cells = nodes.map((n, id) => {
    const nearest = nodes.reduce((min, m, j) => (j === id ? min : Math.min(min, Math.hypot(m.x - n.x, m.y - n.y))), Infinity);
    const hit = 2 * Math.min(60, nearest / 2);
    return { id, x: n.x, y: n.y, r: n.r ?? 40, w: hit, h: hit, shape: 'circle' as const, label: n.label ?? `point ${id + 1}` };
  });
  return {
    kind: o.kind ?? 'graph',
    width: o.width ?? Math.max(0, ...nodes.map((n) => n.x)) + 50,
    height: o.height ?? Math.max(0, ...nodes.map((n) => n.y)) + 50,
    cells,
    lines: links.map(([a, b]) => [at(a).x, at(a).y, at(b).x, at(b).y]),
    neighbours: (id) => [...(sorted[id] ?? [])],
  };
}
