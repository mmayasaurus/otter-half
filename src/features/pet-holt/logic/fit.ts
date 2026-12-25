// Fitting, snapping and stepping (spec 4.3, 4.4). Pure.
import type { Depth, PieceDef, Spot, SpotReason, Zone } from '../types';
import type { RoomSpec, Slot } from './rooms';
import { hasZone, slotById, slotsOf } from './rooms';

export type Shape = Pick<PieceDef, 'zone' | 'w' | 'h'>;
export interface Placed { id: string; def: Shape; spot: Spot }
export type SpotCheck = { ok: true } | { ok: false; reason: SpotReason };

const OK: SpotCheck = { ok: true };
const no = (reason: SpotReason): SpotCheck => ({ ok: false, reason });
const SLOT_REACH = 1.5;
const WALL_SCAN = [1, 2, 3, 0, 4, 5];

const spans = (a: number, aw: number, b: number, bw: number) => a < b + bw && b < a + aw;
const hasDepth = (zone: Zone) => zone === 'floor' || zone === 'hang';

/** The slots a piece takes: `w` neighbours of one fixture, starting at `spot.slot`. */
export function slotsTaken(room: RoomSpec, shape: Shape, slotId: string | undefined): Slot[] | null {
  const first = slotById(room, slotId);
  if (!first) return null;
  const fixture = room.fixtures.find((f) => f.slots.includes(first))!;
  const at = fixture.slots.indexOf(first);
  const taken = fixture.slots.slice(at, at + (shape.zone === 'shelf' ? shape.w : 1));
  return taken.length === (shape.zone === 'shelf' ? shape.w : 1) ? taken : null;
}

/** Do two pieces of one room claim the same cells of the same zone? */
export function collides(room: RoomSpec, a: { def: Shape; spot: Spot }, b: { def: Shape; spot: Spot }): boolean {
  if (a.def.zone !== b.def.zone) return false;
  const zone = a.def.zone;
  if (zone === 'shelf' || zone === 'rack') {
    const mine = slotsTaken(room, a.def, a.spot.slot) ?? [];
    const theirs = slotsTaken(room, b.def, b.spot.slot) ?? [];
    return mine.some((s) => theirs.includes(s));
  }
  if (hasDepth(zone) && (a.spot.depth ?? 0) !== (b.spot.depth ?? 0)) return false;
  if (!spans(a.spot.x ?? 0, a.def.w, b.spot.x ?? 0, b.def.w)) return false;
  return zone !== 'wall' || spans(a.spot.y ?? 0, a.def.h, b.spot.y ?? 0, b.def.h);
}

export function checkSpot(room: RoomSpec, piece: { id?: string; def: Shape }, spot: Spot, others: readonly Placed[]): SpotCheck {
  const { zone, w, h } = piece.def;
  if (zone === 'shelf' || zone === 'rack') {
    const slot = slotById(room, spot.slot);
    if (!slot) return no('zone-not-here');
    if (slot.kind !== zone) return no('slot-kind');
    if (!slotsTaken(room, piece.def, spot.slot)) return no('out-of-bounds');
    return others.some((o) => o.id !== piece.id && collides(room, { def: piece.def, spot }, o)) ? no('slot-taken') : OK;
  }
  const lane = zone === 'water' ? room.water : room.lane;
  if (!lane || spot.zone !== zone) return no('zone-not-here');
  const x = spot.x ?? NaN;
  if (!(x >= lane[0] && x + w - 1 <= lane[1])) return no('out-of-bounds');
  if (zone === 'wall') {
    const y = spot.y ?? NaN;
    if (!(y >= 0 && y + h <= room.rows)) return no('out-of-bounds');
    if (room.fixtures.some((f) => spans(x, w, f.x, f.w) && spans(y, h, f.y, f.h))) return no('fixture');
  } else if (h > room.rows) return no('out-of-bounds');
  return others.some((o) => o.id !== piece.id && collides(room, { def: piece.def, spot }, o)) ? no('occupied') : OK;
}

function columns(room: RoomSpec, shape: Shape): number[] {
  const lane = shape.zone === 'water' ? room.water : room.lane;
  if (!lane) return [];
  const last = lane[1] - shape.w + 1;
  return Array.from({ length: Math.max(0, last - lane[0] + 1) }, (_, i) => lane[0] + i);
}

/** Every position the zone offers, in `firstFit` order, fitting or not. */
function candidates(room: RoomSpec, shape: Shape): Spot[] {
  const { zone } = shape;
  if (zone === 'shelf' || zone === 'rack') {
    return slotsOf(room).filter((s) => s.kind === zone && slotsTaken(room, shape, s.id)).map((s) => ({ zone, slot: s.id }));
  }
  const cols = columns(room, shape);
  const centre = ((cols[0] ?? 0) + (cols[cols.length - 1] ?? 0)) / 2;
  const outward = [...cols].sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre) || a - b);
  if (zone === 'wall') {
    return WALL_SCAN.filter((y) => y + shape.h <= room.rows).flatMap((y) => outward.map((x) => ({ zone, x, y })));
  }
  if (hasDepth(zone)) return ([0, 1] as Depth[]).flatMap((depth) => outward.map((x) => ({ zone, x, depth })));
  return outward.map((x) => ({ zone, x }));
}

/** Every spot that fits right now (tap-to-place pulses them). */
export function fittingSpots(room: RoomSpec, piece: { id?: string; def: Shape }, others: readonly Placed[]): Spot[] {
  return candidates(room, piece.def).filter((spot) => checkSpot(room, piece, spot, others).ok);
}

export function firstFit(room: RoomSpec, piece: { id?: string; def: Shape }, others: readonly Placed[]): Spot | null {
  return candidates(room, piece.def).find((spot) => checkSpot(room, piece, spot, others).ok) ?? null;
}

function pointOf(room: RoomSpec, spot: Spot): { x: number; y: number } {
  const slot = slotById(room, spot.slot);
  return slot ? { x: slot.x, y: slot.y } : { x: spot.x ?? 0, y: spot.y ?? 0 };
}

export function nearestFit(room: RoomSpec, piece: { id?: string; def: Shape }, want: Spot, others: readonly Placed[]): Spot | null {
  const from = pointOf(room, want);
  let best: { spot: Spot; key: number[] } | null = null;
  for (const spot of fittingSpots(room, piece, others)) {
    const at = pointOf(room, spot);
    const key = [Math.abs(at.x - from.x) + Math.abs(at.y - from.y), (spot.depth ?? 0) === (want.depth ?? 0) ? 0 : 1, at.x, at.y];
    if (!best || before(key, best.key)) best = { spot, key };
  }
  if (!best) return null;
  return want.flip ? { ...best.spot, flip: true } : best.spot;
}

function before(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return (a[i] as number) < (b[i] as number);
  return false;
}

export interface Snap { spot: Spot | null; ok: boolean; reason?: SpotReason }

/**
 * Where a dragged piece would land. `ref` is the piece's reference point in room cells: bottom centre, top centre
 * for things that hang, the centre for wall and slot pieces.
 */
export function snap(
  room: RoomSpec, piece: { id?: string; def: Shape; spot?: Spot }, ref: { x: number; y: number }, others: readonly Placed[],
): Snap {
  const { zone, w, h } = piece.def;
  const flip = piece.spot?.flip ? { flip: true } : {};
  if (!hasZone(room, zone)) return { spot: null, ok: false, reason: 'zone-not-here' };

  if (zone === 'shelf' || zone === 'rack') {
    let free: { slot: Slot; d: number } | null = null;
    let any: { slot: Slot; d: number } | null = null;
    for (const slot of slotsOf(room)) {
      const width = slot.kind === zone && zone === 'shelf' ? w : 1;
      const d = Math.hypot(slot.x + width / 2 - ref.x, slot.y + slot.h / 2 - ref.y);
      if (d > SLOT_REACH) continue;
      if (!any || d < any.d) any = { slot, d };
      if (checkSpot(room, piece, { zone, slot: slot.id }, others).ok && (!free || d < free.d)) free = { slot, d };
    }
    if (free) return { spot: { zone, slot: free.slot.id, ...flip }, ok: true };
    if (!any) return { spot: null, ok: false };
    return { spot: null, ok: false, reason: any.slot.kind === zone ? 'slot-taken' : 'slot-kind' };
  }

  const lane = (zone === 'water' ? room.water : room.lane)!;
  const x = clamp(Math.round(ref.x - w / 2), lane[0], lane[1] - w + 1);
  if (zone === 'wall') {
    const y = clamp(Math.round(ref.y - h / 2), 0, room.rows - h);
    return judge(room, piece, { zone, x, y, ...flip }, others);
  }
  if (!hasDepth(zone)) return judge(room, piece, { zone, x, ...flip }, others);
  const depth: Depth = piece.spot?.depth ?? 0;
  const here = judge(room, piece, { zone, x, depth, ...flip }, others);
  if (here.ok) return here;
  const other = judge(room, piece, { zone, x, depth: depth ? 0 : 1, ...flip }, others);
  return other.ok ? other : here;
}

function judge(room: RoomSpec, piece: { id?: string; def: Shape }, spot: Spot, others: readonly Placed[]): Snap {
  const check = checkSpot(room, piece, spot, others);
  return check.ok ? { spot, ok: true } : { spot, ok: false, reason: check.reason };
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export type Direction = 'left' | 'right' | 'up' | 'down';

/** The next fitting spot in one direction, hopping over whatever is in the way; null at the edge. */
export function stepSpot(room: RoomSpec, piece: { id?: string; def: Shape; spot: Spot }, dir: Direction, others: readonly Placed[]): Spot | null {
  const from = pointOf(room, piece.spot);
  const sideways = dir === 'left' || dir === 'right';
  const sign = dir === 'left' || dir === 'up' ? -1 : 1;
  const slotted = piece.spot.slot !== undefined;
  let best: Spot | null = null;
  let least = Infinity;
  for (const spot of fittingSpots(room, piece, others)) {
    if (!slotted && (spot.depth ?? 0) !== (piece.spot.depth ?? 0)) continue;
    const at = pointOf(room, spot);
    const along = (sideways ? at.x - from.x : at.y - from.y) * sign;
    const across = sideways ? at.y - from.y : at.x - from.x;
    if (along <= 0 || across !== 0 || along >= least) continue;
    least = along;
    best = piece.spot.flip ? { ...spot, flip: true } : spot;
  }
  return best;
}

export function sameSpot(a: Spot, b: Spot): boolean {
  return a.zone === b.zone && a.x === b.x && a.y === b.y && (a.depth ?? 0) === (b.depth ?? 0)
    && a.slot === b.slot && Boolean(a.flip) === Boolean(b.flip);
}
