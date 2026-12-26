// Everything the Holt stores and passes around (spec section 5).
import type { ItemId, OwnedItem } from '@/kits/pet-goods-kit';

export type { ItemId };

export type MemberId = string;
/** epoch ms from now() */
export type ServerTime = number;

export type Zone = 'floor' | 'rug' | 'wall' | 'hang' | 'water' | 'shelf' | 'rack';
/** '<fixtureId>:<index>', e.g. 'shelf-a:2' */
export type SlotId = string;
export type Depth = 0 | 1;

export interface Spot {
  zone: Zone;
  /** cells from the room's left edge; not used by slot pieces */
  x?: number;
  /** wall rows from the ceiling; only for 'wall' */
  y?: number;
  /** 0 behind the otters, 1 in front; only for 'floor' and 'hang' */
  depth?: Depth;
  /** only for 'shelf' and 'rack' */
  slot?: SlotId;
  flip?: boolean;
}

export type MoveKind = 'place' | 'move' | 'away' | 'undo' | 'layout';
export type PlacementRoom = 'nook' | 'commons' | 'chest' | 'stowed';
export type PrevSpot = Spot & { room: 'commons' };

/** `pet-holt.placements/{ownedId}`: one place per owned thing, at most. Never deleted. */
export interface Placement extends Partial<Spot> {
  itemId: ItemId;
  variant?: string;
  room: PlacementRoom;
  nookOf?: MemberId;
  moved: { by: MemberId; at: ServerTime; kind: MoveKind; batch?: string };
  /** last time it entered a nook or the commons */
  arrived?: { by: MemberId; at: ServerTime };
  /** the spot before the last move, kept only when that spot was in the commons */
  prev?: PrevSpot | null;
}

export type PlanPiece = Spot & { ownedId: string; itemId: ItemId };

/** `pet-holt.layouts/{newId()}`, 'auto-commons' or 'auto-{memberId}' */
export interface PlanDoc {
  room: 'nook' | 'commons';
  nookOf?: MemberId;
  name: string;
  auto?: boolean;
  savedBy: MemberId;
  savedAt: ServerTime;
  pieces: PlanPiece[];
}

/** `pet-holt.builds/crate-{memberId}` or 'crate-raft' */
export interface CrateDoc {
  kind: 'crate';
  openedBy: MemberId;
  openedAt: ServerTime;
  items: ItemId[];
  /** all three pieces have been handed over */
  granted?: true;
}

/** `pet-holt.me/{memberId}`, private */
export interface MeDoc { seenAt?: ServerTime }

/** The three rooms as they are drawn: the first member's nook is always on the left. */
export type RoomKey = 'west' | 'east' | 'commons';

/** What the Holt needs to know about an item to place it. */
export interface PieceDef {
  itemId: ItemId;
  name: string;
  zone: Zone;
  w: number;
  h: number;
  animated: boolean;
  sound?: string;
}

/** An owned thing with the place it effectively has right now. */
export interface DenPiece {
  id: string;
  item: OwnedItem;
  def: PieceDef;
  /** 'free' = no place at all; 'chest' = lifted out of the commons, or the Raft's and put away */
  where: RoomKey | 'chest' | 'free';
  /** set when `where` is a room */
  spot?: Spot;
  doc?: Placement;
  /** server revision of the placement document, 0 when there is none */
  rev: number;
  /** a write of mine has not been confirmed yet (my nook, offline: any time; shared space: under a second) */
  pending: boolean;
  /** that write is a compare-and-set still waiting for its answer */
  inFlight: boolean;
}

/** Who has which nook: [first member, second member or null]. */
export type Nooks = [west: MemberId, east: MemberId | null];

export interface DenState {
  nooks: Nooks;
  pieces: ReadonlyMap<string, DenPiece>;
}

export type SpotReason = 'zone-not-here' | 'out-of-bounds' | 'fixture' | 'occupied' | 'slot-kind' | 'slot-taken';
export type MoveReason = SpotReason
  | 'not-your-nook' | 'not-yours' | 'room-full' | 'held-by-partner' | 'offline-shared' | 'pending'
  | 'no-room-back' | 'nothing-to-undo' | 'gone';

export type Action =
  /** `restore`: undoing my own "put away", which is not an arrival */
  | { do: 'put'; to: RoomKey; spot: Spot; restore?: boolean }
  | { do: 'away' }
  | { do: 'home' }
  | { do: 'undo' };

/** One write to `pet-holt.placements`. `ifRev` set = compare-and-set. */
export interface PlacementWrite {
  id: string;
  next: Placement;
  ifRev?: number;
}

export type LiveRoom = 'den' | RoomKey;
export type LiveMsg =
  | { t: 'here'; room: LiveRoom; re?: boolean }
  | { t: 'bye' }
  | { t: 'hold'; id: string }
  | { t: 'drop'; id: string };
