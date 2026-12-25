// Rig geometry in a 0 0 240 240 box (spec 4.1): pivots, part shapes as path data, slot anchors, and the small
// transform maths the tests and the pair scene need. L and R are the VIEWER's left and right.
import type { WearSlot } from '../types';
import type { PoseDef } from './poses';

export const RIG = 240;
export const PIVOT = {
  root: [120, 150], tail: [120, 196], flipL: [103, 198], flipR: [137, 198], armL: [86, 112], armR: [154, 112],
  neck: [120, 98],
} as const;
export const BODY = { cx: 120, cy: 146, rx: 40, ry: 58 } as const;
export const BELLY = { cx: 120, cy: 152, rx: 27, ry: 43 } as const;
export const HEAD = { cx: 120, cy: 66, rx: 36, ry: 31 } as const;
export const MUZZLE = { cx: 120, cy: 78, rx: 21, ry: 15 } as const;
export const EYES = { l: [105, 62], r: [135, 62], radius: 4.5 } as const;
export const NOSE = [120, 70] as const;
export const MOUTH = [120, 82] as const;
export const ARM_LENGTH = 42;
export const PAW_RADIUS = 10;
export const BIB_BOX = { x: 100, y: 96, w: 40, h: 26 } as const;
export const RING = { cy: 156, rx: 58, ry: 12 } as const;

/** No wearable outside the face slot may paint inside this box (head coordinates). */
export const FACE_SAFE = { x: 90, y: 48, w: 60, h: 44 } as const;

/** Where each slot's local (0,0) sits, in rig coordinates at rest. Paws and held ride on the arm tips. */
export const SLOT_ANCHOR: Record<Exclude<WearSlot, 'paws' | 'held'>, readonly [number, number]> = {
  head: [120, 38], face: [120, 62], neck: [120, 100], body: [120, 140], back: [120, 130], tail: [120, 223.6],
};
/** The tail slot sits 60% along the tail, in the tail's own frame (pivot at 0,0, pointing down). */
export const TAIL_SLOT_Y = 46 * 0.6;

const r1 = (v: number): number => Math.round(v * 10) / 10;

/** Tapered paddle from the pivot (0,0) down to a rounded tip. */
export function tailPath(broad: boolean): string {
  const b = broad ? 11.5 : 9;
  const t = broad ? 6.5 : 5;
  return `M${-b} -8 L${-t} 40 Q${-t} 46 0 46 Q${t} 46 ${t} 40 L${b} -8 Z`;
}

/** A 20 x 30 paddle with three toe notches, hanging from its pivot at (0,0). */
export const FLIPPER_PATH = 'M-5 -5 C-10 5 -11 17 -10 24 Q-9.4 30 -6.6 29.6 Q-4.6 29.8 -3.4 26 '
  + 'Q-2.2 30.6 0 30.6 Q2.2 30.6 3.4 26 Q4.6 29.8 6.6 29.6 Q9.4 30 10 24 C11 17 10 5 5 -5 Z';

/** Rounded triangle 13 x 9, point down, centred on (0,0). */
export const NOSE_PATH = 'M-5 -4.5 Q0 -6 5 -4.5 Q7.6 -3.4 5.6 -0.6 L1.6 3.8 Q0 5.2 -1.6 3.8 L-5.6 -0.6 Q-7.6 -3.4 -5 -4.5 Z';

/** A soft fur tuft: its base sits on the silhouette at (0,0) and the tip points along +x. */
export function tuftPath(size: number): string {
  const s = size;
  return `M-1.5 ${r1(-s * 0.6)} Q${r1(s * 0.55)} ${r1(-s * 0.42)} ${r1(s)} ${r1(s * 0.08)} Q${r1(s * 0.4)} ${r1(s * 0.2)} -1.5 ${r1(s * 0.6)}`;
}

/** A point on an ellipse and the outward angle there (degrees), for placing tufts. */
export function onEllipse(e: { cx: number; cy: number; rx: number; ry: number }, deg: number): { x: number; y: number; a: number } {
  const t = (deg * Math.PI) / 180;
  const x = e.cx + e.rx * Math.cos(t);
  const y = e.cy + e.ry * Math.sin(t);
  const a = (Math.atan2(Math.sin(t) / e.ry, Math.cos(t) / e.rx) * 180) / Math.PI;
  return { x: r1(x), y: r1(y), a: r1(a) };
}

export type Pt = readonly [number, number];

/** Rotate a point about a centre, SVG-style (y down, positive = clockwise on screen). */
export function rotate(p: Pt, c: Pt, deg: number): [number, number] {
  const t = (deg * Math.PI) / 180;
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  return [c[0] + dx * Math.cos(t) - dy * Math.sin(t), c[1] + dx * Math.sin(t) + dy * Math.cos(t)];
}

/** SVG rotation for an arm or flipper: the same lift number gives a symmetric pose. */
export const limbRotation = (side: 'L' | 'R', lift: number): number => (side === 'L' ? lift : -lift);

/** Paw centre for a lift, in body coordinates (before the pose's root transform). */
export function pawCentre(side: 'L' | 'R', lift: number, armScale = 1): [number, number] {
  const pivot = side === 'L' ? PIVOT.armL : PIVOT.armR;
  return rotate([pivot[0], pivot[1] + ARM_LENGTH * armScale], pivot, limbRotation(side, lift));
}

/** A body-coordinate point expressed in the head's own coordinates for a pose (undoing the head transform). */
export function toHeadSpace(p: Pt, pose: Pick<PoseDef, 'head'>, headScale = 1, lift = 0): [number, number] {
  const h = pose.head ?? {};
  const moved: Pt = [p[0] - (h.x ?? 0), p[1] - (h.y ?? 0) + lift];
  const un = rotate(moved, PIVOT.neck, -(h.r ?? 0));
  return [PIVOT.neck[0] + (un[0] - PIVOT.neck[0]) / headScale, PIVOT.neck[1] + (un[1] - PIVOT.neck[1]) / headScale];
}

export interface Box { x: number; y: number; w: number; h: number }
export const boxesOverlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Which paw carries the held item, or where it rests, for a core pose (spec 4.6 overrides). */
export function heldPlacement(pose: PoseDef): { at: 'belly' | 'L' | 'R' | 'hidden' } {
  switch (pose.id) {
    case 'float': case 'breathe': case 'carry': return { at: 'belly' };
    case 'sleep-kelp': case 'nap-blanket': return { at: 'hidden' };
    case 'wave': case 'hold-right': case 'groom': return { at: 'L' };
    default: return { at: 'R' };
  }
}

/** Slots a pose tucks away entirely (spec 4.6 overrides). */
export function poseHiddenSlots(pose: PoseDef): WearSlot[] {
  if (pose.id === 'nap-blanket') return ['body', 'paws', 'tail', 'held', 'back'];
  if (pose.id === 'sleep-kelp') return ['held'];
  return [];
}
