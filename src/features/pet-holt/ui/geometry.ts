// Where things are drawn, in cells from the room's top left corner. Pure.
import type { PieceDef, RoomKey, Spot } from '../types';
import { FLOOR_LINE, ROOMS, slotById } from '../logic/rooms';

export interface Box { x: number; y: number; w: number; h: number }
type Shape = Pick<PieceDef, 'zone' | 'w' | 'h'>;

/** top of the floor band and the height of the whole room, wall and floor */
export const FLOOR_TOP = 6;
export const ROOM_HEIGHT = 7;
/** the waterline of the Mouth, and where the keel of a floating piece rests */
export const WATER_TOP = 5.35;
const KEEL = 6.2;
const RUG = { top: 6.05, height: 0.9 };

export function boxOf(room: RoomKey, def: Shape, spot: Spot): Box {
  const x = spot.x ?? 0;
  switch (def.zone) {
    case 'wall': return { x, y: spot.y ?? 0, w: def.w, h: def.h };
    case 'hang': return { x, y: 0, w: def.w, h: def.h };
    case 'floor': return { x, y: (spot.depth ? FLOOR_LINE.front : FLOOR_LINE.back) - def.h, w: def.w, h: def.h };
    case 'rug': return { x, y: RUG.top, w: def.w, h: RUG.height };
    case 'water': return { x, y: KEEL - def.h, w: def.w, h: def.h };
    default: {
      const slot = slotById(ROOMS[room], spot.slot);
      return slot ? { x: slot.x, y: slot.y, w: def.zone === 'shelf' ? def.w : slot.w, h: slot.h } : { x: 0, y: 0, w: 1, h: 1 };
    }
  }
}

/** How far a dragged piece floats above the finger, so it stays in sight. */
export const LIFT = 0.6;

/** The dragged piece's box for a finger at (x, y): resting just above it, whatever its zone. */
export function heldBox(def: Shape, finger: { x: number; y: number }): Box {
  const h = def.zone === 'rug' ? RUG.height : def.zone === 'rack' ? 2 : def.h;
  return { x: finger.x - def.w / 2, y: finger.y - LIFT - h, w: def.w, h };
}

/** The point the snapping rules look at: bottom centre, top centre for what hangs, the middle for walls and slots. */
export function refPoint(def: Shape, box: Box): { x: number; y: number } {
  const y = def.zone === 'hang' ? box.y : def.zone === 'wall' || def.zone === 'shelf' || def.zone === 'rack' ? box.y + box.h / 2 : box.y + box.h;
  return { x: box.x + box.w / 2, y };
}

export function centreOf(box: Box): { x: number; y: number } {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

/** The piece whose edge is closest to a touch, within reach. Later pieces are drawn on top, so they win ties. */
export function nearestBox<T extends { box: Box }>(items: readonly T[], at: { x: number; y: number }, reach: number): T | null {
  let best: T | null = null;
  let least = reach;
  for (const item of items) {
    const { box } = item;
    const dx = Math.max(box.x - at.x, 0, at.x - box.x - box.w);
    const dy = Math.max(box.y - at.y, 0, at.y - box.y - box.h);
    const d = Math.hypot(dx, dy);
    if (d <= least) { least = d; best = item; }
  }
  return best;
}
