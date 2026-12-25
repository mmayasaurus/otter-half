// The three rooms: cells, fixtures and slots (spec 4.1). Pure.
import type { MemberId, Nooks, RoomKey, SlotId, Zone } from '../types';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Slot extends Rect { id: SlotId; kind: 'shelf' | 'rack' }
export interface Fixture extends Rect {
  id: string;
  /** false = drawn as a chalk sketch: the cells are taken, the slots do not exist yet */
  built: boolean;
  slots: Slot[];
}
export interface RoomSpec {
  key: RoomKey;
  cols: number;
  rows: number;
  /** first and last column a floor, rug, hang or wall piece may use */
  lane: readonly [min: number, max: number];
  /** first and last column of the open water, if the room has any */
  water: readonly [min: number, max: number] | null;
  cap: number;
  fixtures: Fixture[];
}

export const WALL_ROWS = 6;
export const FLOOR_BAND = 1;
/** where the feet of back and front floor pieces, and of the otters, touch the floor band (cells from the ceiling) */
export const FLOOR_LINE = { back: 6.15, front: 6.6, otter: 6.4 } as const;

function fixture(id: string, r: Rect, slot?: { kind: Slot['kind']; count: number }, built = true): Fixture {
  const slots: Slot[] = [];
  if (slot && built) {
    for (let i = 0; i < slot.count; i++) {
      slots.push({ id: `${id}:${i}`, kind: slot.kind, x: r.x + i, y: r.y, w: 1, h: r.h });
    }
  }
  return { id, ...r, built, slots };
}

function nook(key: 'west' | 'east'): RoomSpec {
  const west = key === 'west';
  return {
    key, cols: 6, rows: WALL_ROWS, lane: [0, 5], water: null, cap: 8,
    fixtures: [
      fixture('window', { x: west ? 0 : 4, y: 1, w: 2, h: 2 }),
      fixture('nook-shelf', { x: west ? 3 : 0, y: 2, w: 3, h: 1 }, { kind: 'shelf', count: 3 }),
    ],
  };
}

export const ROOMS: Readonly<Record<RoomKey, RoomSpec>> = {
  west: nook('west'),
  east: nook('east'),
  commons: {
    key: 'commons', cols: 12, rows: WALL_ROWS, lane: [3, 11], water: [0, 2], cap: 11,
    fixtures: [
      fixture('shelf-a', { x: 4, y: 1, w: 4, h: 1 }, { kind: 'shelf', count: 4 }),
      fixture('shelf-b', { x: 4, y: 3, w: 4, h: 1 }, { kind: 'shelf', count: 4 }, false),
      fixture('rack', { x: 9, y: 1, w: 3, h: 2 }, { kind: 'rack', count: 3 }),
    ],
  },
};

export const ROOM_KEYS: readonly RoomKey[] = ['west', 'east', 'commons'];

export function slotsOf(room: RoomSpec): Slot[] {
  return room.fixtures.flatMap((f) => f.slots);
}
export function slotById(room: RoomSpec, id: SlotId | undefined): Slot | undefined {
  return id === undefined ? undefined : slotsOf(room).find((s) => s.id === id);
}
export function fixtureOfSlot(id: SlotId): string {
  return id.slice(0, id.lastIndexOf(':'));
}

/** Slot pieces have their own limit (the slots) and do not count toward a room's cap. */
export function isLane(zone: Zone): boolean {
  return zone !== 'shelf' && zone !== 'rack';
}

/** Does this room have anywhere at all for that zone? */
export function hasZone(room: RoomSpec, zone: Zone): boolean {
  if (zone === 'water') return room.water !== null;
  if (zone === 'shelf' || zone === 'rack') return slotsOf(room).some((s) => s.kind === zone);
  return true;
}

export function nookKeyOf(nooks: Nooks, member: MemberId): 'west' | 'east' | null {
  return nooks[0] === member ? 'west' : nooks[1] === member ? 'east' : null;
}
export function ownerOfRoom(nooks: Nooks, room: RoomKey): MemberId | null {
  return room === 'west' ? nooks[0] : room === 'east' ? nooks[1] : null;
}

/** West nook = first member by `joinedAt`, then id: the same picture on both phones. */
export function nooksOf(members: readonly { id: MemberId; joinedAt: number }[]): Nooks {
  const [first, second] = [...members].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
  return [first?.id ?? '', second?.id ?? null];
}
