// Test helper: measures composed drawings without a browser, by sampling every path.
import type { SvgNode } from '../types';

type Xy = [number, number];
type M = [number, number, number, number, number, number];
export interface Box { x0: number; y0: number; x1: number; y1: number }

const STEPS = 12;
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function arc([x1, y1]: Xy, a: number[], [x2, y2]: Xy): Xy[] {
  let [rx, ry] = [Math.abs(a[0]!), Math.abs(a[1]!)];
  const phi = (a[2]! * Math.PI) / 180;
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const [px, py] = [c * dx + s * dy, -s * dx + c * dy];
  const grow = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2);
  if (grow > 1) [rx, ry] = [rx * grow, ry * grow];
  const k = (a[3] === a[4] ? -1 : 1) * Math.sqrt(Math.max(0, (rx * ry) ** 2 / ((rx * py) ** 2 + (ry * px) ** 2) - 1));
  const [cx, cy] = [(k * rx * py) / ry, (-k * ry * px) / rx];
  const from = Math.atan2((py - cy) / ry, (px - cx) / rx);
  let sweep = Math.atan2((-py - cy) / ry, (-px - cx) / rx) - from;
  if (a[4] && sweep < 0) sweep += 2 * Math.PI;
  if (!a[4] && sweep > 0) sweep -= 2 * Math.PI;
  const [mx, my] = [c * cx - s * cy + (x1 + x2) / 2, s * cx + c * cy + (y1 + y2) / 2];
  return Array.from({ length: STEPS * 2 }, (_, i) => {
    const t = from + (sweep * (i + 1)) / (STEPS * 2);
    return [mx + c * rx * Math.cos(t) - s * ry * Math.sin(t), my + s * rx * Math.cos(t) + c * ry * Math.sin(t)];
  });
}

const seen = new Map<string, Xy[]>();
export function samplePath(d: string): Xy[] {
  let pts = seen.get(d);
  if (!pts) seen.set(d, (pts = trace(d)));
  return pts;
}

function trace(d: string): Xy[] {
  const out: Xy[] = [];
  let at: Xy = [0, 0];
  let start: Xy = [0, 0];
  let ctrl: Xy | undefined;
  for (const [, letter, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const up = letter!.toUpperCase();
    const need = ARGS[up];
    if (need === undefined) throw new Error(`unknown path command ${letter} in ${d}`);
    const rel = letter !== up;
    const nums = [...rest!.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map((m) => Number(m[0]));
    if (need ? nums.length === 0 || nums.length % need : nums.length) throw new Error(`bad numbers after ${letter} in ${d}`);
    if (up === 'Z') { at = start; ctrl = undefined; continue; }
    for (let i = 0; i < nums.length; i += need) {
      const v = nums.slice(i, i + need);
      const from = at;
      if (up === 'H') at = [rel ? at[0] + v[0]! : v[0]!, at[1]];
      else if (up === 'V') at = [at[0], rel ? at[1] + v[0]! : v[0]!];
      else {
        const abs = up === 'A' ? v : v.map((q, j) => (rel ? q + from[j % 2]! : q));
        const end: Xy = up === 'A' && rel ? [v[5]! + from[0], v[6]! + from[1]] : [abs[need - 2]!, abs[need - 1]!];
        if (up === 'A') out.push(...arc(from, v, end));
        else if (up !== 'M' && up !== 'L') {
          const mirror: Xy = ctrl ? [2 * from[0] - ctrl[0], 2 * from[1] - ctrl[1]] : from;
          const pts: Xy[] = [from];
          if (up === 'S' || up === 'T') pts.push(mirror);
          for (let j = 0; j < need; j += 2) pts.push([abs[j]!, abs[j + 1]!]);
          ctrl = pts[pts.length - 2]!;
          for (let s = 1; s <= STEPS; s++) {
            let level = pts;
            while (level.length > 1) level = level.slice(1).map((p, j) => [level[j]![0] + (p[0] - level[j]![0]) * s / STEPS, level[j]![1] + (p[1] - level[j]![1]) * s / STEPS]);
            out.push(level[0]!);
          }
        }
        at = end;
        if (up === 'M' && i === 0) start = at;
      }
      if (!'CSQT'.includes(up)) ctrl = undefined;
      out.push(at);
    }
  }
  return out;
}

const mul = (a: M, b: M): M => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

function matrix(t: string): M {
  let m: M = [1, 0, 0, 1, 0, 0];
  for (const [, fn, body] of t.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = body!.split(/[\s,]+/).filter(Boolean).map(Number);
    if (fn === 'translate') m = mul(m, [1, 0, 0, 1, v[0]!, v[1] ?? 0]);
    else if (fn === 'scale') m = mul(m, [v[0]!, 0, 0, v[1] ?? v[0]!, 0, 0]);
    else if (fn === 'rotate') { const a = (v[0]! * Math.PI) / 180; m = mul(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); }
    else throw new Error(`unknown transform ${fn}`);
  }
  return m;
}

const ring = (cx: number, cy: number, rx: number, ry: number): Xy[] =>
  Array.from({ length: 24 }, (_, i) => [cx + rx * Math.cos((i * Math.PI) / 12), cy + ry * Math.sin((i * Math.PI) / 12)]);

/** Every drawn shape with its box in root units (outlines not counted), in paint order. */
export function shapeBoxes(node: SvgNode, m: M = [1, 0, 0, 1, 0, 0], slot = ''): { node: SvgNode; slot: string; box: Box }[] {
  if (node.tag === 'defs') return [];
  const at = node.attrs.transform === undefined ? m : mul(m, matrix(String(node.attrs.transform)));
  const here = String(node.attrs['data-slot'] ?? slot);
  const num = (k: string) => Number(node.attrs[k]);
  let pts: Xy[] = [];
  if (node.tag === 'path') pts = samplePath(String(node.attrs.d));
  if (node.tag === 'circle') pts = ring(num('cx'), num('cy'), num('r'), num('r'));
  if (node.tag === 'ellipse') pts = ring(num('cx'), num('cy'), num('rx'), num('ry'));
  const kids = (node.children ?? []).flatMap((c) => shapeBoxes(c, at, here));
  if (!pts.length) return kids;
  const xs = pts.map(([x, y]) => at[0] * x + at[2] * y + at[4]);
  const ys = pts.map(([x, y]) => at[1] * x + at[3] * y + at[5]);
  return [{ node, slot: here, box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } }, ...kids];
}
export const union = (boxes: Box[]): Box => ({
  x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)),
  x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)) });
