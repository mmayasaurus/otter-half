// From catalog items and placement documents to "what is where" (spec 4.2, 4.13). Pure.
import type { ItemDef, OwnedItem } from '@/kits/pet-goods-kit';
import type { DenPiece, DenState, MemberId, Nooks, PieceDef, Placement, RoomKey, Spot, Zone } from '../types';
import { ROOMS, isLane, nookKeyOf, slotById } from './rooms';

type Limit = { w: readonly [number, number]; h: readonly [number, number] };
const LIMITS: Readonly<Record<Zone, Limit>> = {
  floor: { w: [1, 4], h: [1, 5] },
  // the catalog's smallest mat is one cell wide, so rugs start at 1 (the spec's table says 2)
  rug: { w: [1, 5], h: [1, 2] },
  wall: { w: [1, 4], h: [1, 4] },
  hang: { w: [1, 4], h: [1, 4] },
  water: { w: [1, 3], h: [1, 2] },
  shelf: { w: [1, 2], h: [1, 2] },
  rack: { w: [1, 1], h: [2, 2] },
};

const within = (n: number, [lo, hi]: readonly [number, number]) => Number.isInteger(n) && n >= lo && n <= hi;

/** How an item sits in the den, or null when it is not something the den can show. */
export function pieceDef(item: ItemDef | undefined, name = item?.name ?? ''): PieceDef | null {
  if (!item) return null;
  if (item.kind === 'keepsake') return { itemId: item.id, name, zone: 'shelf', w: 1, h: 1, animated: false };
  if (item.kind === 'blanket') return { itemId: item.id, name, zone: 'rack', w: 1, h: 2, animated: false };
  if (item.kind !== 'decor' || !item.decor) return null;
  const { zone, w, h, animated, sound } = item.decor;
  const limit = LIMITS[zone];
  if (!limit || !within(w, limit.w) || !within(h, limit.h)) return null;
  return { itemId: item.id, name, zone, w, h, animated: animated === true, ...(sound ? { sound } : {}) };
}

/** The drawable, legal version of a stored position; null when it points at something that does not exist here. */
export function cleanSpot(room: RoomKey, def: PieceDef, raw: Partial<Spot>): Spot | null {
  if (raw.zone !== def.zone) return null;
  const spec = ROOMS[room];
  const flip = raw.flip ? { flip: true } : {};
  if (!isLane(def.zone)) {
    const slot = slotById(spec, raw.slot);
    return slot && slot.kind === def.zone ? { zone: def.zone, slot: slot.id, ...flip } : null;
  }
  const lane = def.zone === 'water' ? spec.water : spec.lane;
  if (!lane) return null;
  const x = clampInt(raw.x, lane[0], lane[1] - def.w + 1);
  if (def.zone === 'wall') return { zone: 'wall', x, y: clampInt(raw.y, 0, spec.rows - def.h), ...flip };
  if (def.zone === 'floor' || def.zone === 'hang') return { zone: def.zone, x, depth: raw.depth === 1 ? 1 : 0, ...flip };
  return { zone: def.zone, x, ...flip };
}

function clampInt(value: number | undefined, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : min;
  return Math.max(min, Math.min(Math.max(min, max), n));
}

export interface PlacementRow {
  id: string;
  data: Placement;
  rev: number;
  pending: boolean;
}

/** Where a piece effectively is (4.13, cases 1 to 4). */
export function effective(owner: OwnedItem['owner'], def: PieceDef, doc: Placement | undefined, nooks: Nooks):
{ where: DenPiece['where']; spot?: Spot } {
  if (!doc) return { where: 'free' };
  if (doc.room === 'chest') return { where: 'chest' };
  if (doc.room === 'nook' && doc.nookOf) {
    const key = nookKeyOf(nooks, doc.nookOf);
    // a personal piece in somebody else's nook changed hands: its new owner has it to place
    if (!key || (owner !== 'raft' && owner !== doc.nookOf)) return { where: 'free' };
    const spot = cleanSpot(key, def, doc);
    return spot ? { where: key, spot } : { where: 'free' };
  }
  if (doc.room === 'commons') {
    const spot = cleanSpot('commons', def, doc);
    return spot ? { where: 'commons', spot } : { where: 'free' };
  }
  return { where: 'free' };
}

export interface BuildInput {
  nooks: Nooks;
  owned: readonly OwnedItem[];
  rows: ReadonlyMap<string, PlacementRow>;
  /** pieces whose compare-and-set has not been answered yet (the row already shows the hoped-for spot) */
  claims?: ReadonlySet<string>;
  defOf: (item: OwnedItem) => PieceDef | null;
}

export function buildState({ nooks, owned, rows, claims, defOf }: BuildInput): DenState {
  const pieces = new Map<string, DenPiece>();
  for (const item of owned) {
    const def = defOf(item);
    if (!def) continue;
    const row = rows.get(item.id);
    const doc = row?.data;
    const inFlight = claims?.has(item.id) === true;
    pieces.set(item.id, {
      id: item.id, item, def, ...effective(item.owner, def, doc, nooks),
      ...(doc ? { doc } : {}),
      rev: row?.rev ?? 0,
      pending: inFlight || row?.pending === true,
      inFlight,
    });
  }
  return { nooks, pieces };
}

export type PlacedPiece = DenPiece & { where: RoomKey; spot: Spot };

export function isPlaced(piece: DenPiece): piece is PlacedPiece {
  return piece.spot !== undefined;
}

export function piecesIn(state: DenState, room: RoomKey): PlacedPiece[] {
  const out: PlacedPiece[] = [];
  for (const piece of state.pieces.values()) if (piece.where === room && isPlaced(piece)) out.push(piece);
  return out.sort(byColumn);
}

export function byColumn(a: PlacedPiece, b: PlacedPiece): number {
  return columnOf(a) - columnOf(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function columnOf(piece: PlacedPiece): number {
  return piece.spot.x ?? slotById(ROOMS[piece.where], piece.spot.slot)?.x ?? 0;
}

/** Pieces that count toward a room's cap. */
export function laneCount(state: DenState, room: RoomKey): number {
  return piecesIn(state, room).filter((p) => isLane(p.def.zone)).length;
}

export type DrawerTab = 'mine' | 'chest';

/** What waits in each drawer tab: my own things not on show, and the Raft's plus whatever was lifted out. */
export function drawerPieces(state: DenState, tab: DrawerTab, me: MemberId): DenPiece[] {
  const out: DenPiece[] = [];
  for (const p of state.pieces.values()) {
    const mine = p.where === 'free' && p.item.owner === me;
    const chest = p.where === 'chest' || (p.where === 'free' && p.item.owner === 'raft');
    if (tab === 'mine' ? mine : chest) out.push(p);
  }
  return out.sort((a, b) => b.item.acquiredAt - a.item.acquiredAt || (a.id < b.id ? -1 : 1));
}
