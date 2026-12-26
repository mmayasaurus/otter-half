import type { AnchorName, Facing, Pose, PoseDef } from '../types';

const p = (hip: [number, number], lean: number, squash: [number, number], head: [number, number, number], handF: [number, number],
  handB: [number, number], back: [number, number, number], front: [number, number, number], tail: number,
  tool: number | 'back' | 'ground', expression: PoseDef['expression']): PoseDef => ({
  hip, lean, squash, head, handF, handB, feet: [back, front], tail, expression,
  toolAt: typeof tool === 'number' ? 'hand' : tool, toolRot: typeof tool === 'number' ? tool : 0, raised: handF[1] < head[1],
});

/** World units on the 64 box, facing right. Lean and rotations in degrees, positive = toward +x. */
export const POSE_TABLE: Record<Pose, PoseDef> = {
  idle: p([32, 51], 0, [100, 100], [33, 21, 0], [47, 43], [24, 42], [27, 56.5, 0], [36, 56.5, 0], 0, 20, 'calm'),
  ready: p([31, 51], 6, [100, 100], [35, 21, -3], [46, 38], [39, 41], [25, 56.5, 0], [37, 56.5, 0], 12, 44, 'determined'),
  act: p([33, 51], 14, [96, 103], [41, 21.5, 6], [48, 35], [25, 37], [23, 56.5, -8], [40, 56.5, 0], 24, 55, 'determined'),
  guard: p([30, 52], -4, [105, 95], [30, 23, -3], [48.5, 39], [42, 42], [26, 56.5, 0], [38, 56.5, 0], -10, 8, 'determined'),
  cheer: p([32, 50], 0, [98, 103], [33, 19, -6], [50, 14], [17, 16], [28, 56, 0], [36, 56, 0], 30, 'back', 'grin'),
  frazzled: p([31, 55], -8, [108, 90], [29, 30, 12], [40, 45], [22, 53], [40, 57, -22], [46, 56.5, -30], -20, 'ground', 'oops'),
  sit: p([31, 55], -3, [104, 94], [32, 26, 0], [41, 48], [25, 50], [40, 57, -18], [46, 56.5, -24], 10, 'back', 'calm'),
  pull: p([28, 52], -16, [100, 100], [24, 22, -6], [44, 38], [40, 40], [31, 56.5, 0], [41, 56, -6], -26, 'back', 'determined'),
  wave: p([32, 51], 0, [100, 100], [33, 21, 5], [51, 17], [24, 42], [27, 56.5, 0], [36, 56.5, 0], 6, 'back', 'grin'),
};

/** Body-local and head-local fixed points. */
export const BODY_ANCHOR = { neck: [1, -24], chest: [3, -13], belt: [1, -5], back: [-6, -14] } as const;
export const HEAD_ANCHOR = { crown: [0, -9], headTop: [0, -11] } as const;
export const SHOULDER_F = [6, -18] as const;
export const SHOULDER_B = [-5, -18] as const;
export const TAIL_ROOT = [-9, -3] as const;
export const GROUND = [17, 60.4] as const;
export const GROUND_Y = 58;

export const r1 = (n: number): number => Math.round(n * 10) / 10 || 0;
export const rot = ([x, y]: readonly [number, number], deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};

/** Body-local point to world: translate(hip) rotate(lean) scale(squash). */
export function bodyPoint(d: PoseDef, [x, y]: readonly [number, number]): [number, number] {
  const [a, b] = rot([(x * d.squash[0]) / 100, (y * d.squash[1]) / 100], d.lean);
  return [r1(d.hip[0] + a), r1(d.hip[1] + b)];
}
export function headPoint(d: PoseDef, at: readonly [number, number]): [number, number] {
  const [a, b] = rot(at, d.head[2]);
  return [r1(d.head[0] + a), r1(d.head[1] + b)];
}

/** Control point of the elbow: the middle of the limb pushed `bend` units to its right-hand side. */
export function elbow(s: readonly [number, number], h: readonly [number, number], bend: number): [number, number] {
  const [dx, dy] = [h[0] - s[0], h[1] - s[1]];
  const len = Math.hypot(dx, dy) || 1;
  return [(s[0] + h[0]) / 2 + (-dy / len) * bend, (s[1] + h[1]) / 2 + (dx / len) * bend];
}
export function armPath(s: readonly [number, number], h: readonly [number, number], bend: number): string {
  const e = elbow(s, h, bend);
  return `M${r1(s[0])} ${r1(s[1])}Q${r1(e[0])} ${r1(e[1])} ${r1(h[0])} ${r1(h[1])}`;
}

/** Where a point of the rig lands inside a HeroFigure box: px when `size` is given, else 64-units. */
export function poseAnchor(pose: Pose, anchor: AnchorName, o: { facing?: Facing; size?: number } = {}): [number, number] {
  const d = POSE_TABLE[pose] ?? POSE_TABLE.idle;
  let at: readonly [number, number];
  switch (anchor) {
    case 'hip': at = d.hip; break;
    case 'handF': at = d.handF; break;
    case 'handB': at = d.handB; break;
    case 'ground': at = GROUND; break;
    case 'crown': case 'headTop': at = headPoint(d, HEAD_ANCHOR[anchor]); break;
    default: at = bodyPoint(d, BODY_ANCHOR[anchor] ?? [0, 0]);
  }
  const x = o.facing === 'left' ? 64 - at[0] : at[0];
  const k = o.size !== undefined && o.size > 0 && Number.isFinite(o.size) ? o.size / 64 : 1;
  return [r1(x * k), r1(at[1] * k)];
}
