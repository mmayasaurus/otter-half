// The documents this module owns. Everything else about an expedition lives in rpg-save.
import type { Id, ItemInstance, MemberId, NodeKind, Rarity } from '@/kits/rpg-engine';

export const COLL = {
  trips: 'rpg-expedition.trips', waymarks: 'rpg-expedition.waymarks', stalls: 'rpg-expedition.stalls',
  caches: 'rpg-expedition.caches', kitlog: 'rpg-expedition.kitlog',
} as const;
/** The version this build writes. A document above it is read-only here. */
export const V = 1;

export interface DigestStop { nodeId: string; kind: NodeKind; defId?: Id; sync?: 1; split?: MemberId }
export interface Highlight { id: Id; v: Record<string, string | number> }
export interface Digest {
  v: 1; route: DigestStop[]; xp: number;
  finds: Record<MemberId, { baseId: Id; rarity: Rarity }[]>;
  mats: Record<MemberId, Record<Id, number>>;
  /** Template id and values, no prose. */
  highlights: Highlight[];
}

export interface PackedMark { counts: Record<Id, number>; state: 'loading' | 'aboard' }
export interface TripDoc {
  v: number; id: string;
  /** 'sync.3', 'split.3.a' (whose pick won row 3, by seat), 'buff.<runId>', 'regroup.<runId>', 'digest';
   *  and two notes for the other phone: 'full.3' (the Tether had no room), 'tide.<runId>' (there were supplies to lose). */
  claims: Record<string, 1>;
  /** When each of us set off. */
  briefed: Record<MemberId, number>;
  packed: Record<MemberId, PackedMark>;
  /** Node id -> the run of its follow-up. Read by rpg-hub. */
  follow: Record<string, string>;
  /** The farthest row ever readable. */
  seenTo: number;
  /** Who has opened the summary. */
  read: Record<MemberId, number>;
  digest?: Digest;
}

export interface WaymarkDoc {
  v: number; id: string; expeditionId: string; nodeId: string; row: number; from: MemberId;
  text: string; stamp: Id | null; onArrival: boolean; at: number; editedAt?: number; readAt?: number;
}

export type ItemSeedLike = Pick<ItemInstance, 'baseId' | 'ilvl' | 'rarity' | 'plus' | 'stat' | 'traitId'>;
export type StallGood = { id: string; shells: number; limit: number; tag?: 'brought-back' } & (
  | { k: 'item'; seed: ItemSeedLike } | { k: 'mat'; materialId: Id; n: number });
export interface StallDoc {
  v: number; runId: string; expeditionId: string; shell: string; greetingId: number;
  goods: StallGood[];
  /** Slot id -> copy number -> who bought it. */
  sold: Record<string, Record<string, MemberId>>;
  here: Record<MemberId, 1>; at: number;
}
export interface CacheDoc {
  v: number; runId: string; lid?: MemberId; lean: Record<MemberId, 0 | 1>;
  /** Whose choice it was in the end, so that the other phone can say so. */
  took?: { by: MemberId; materialId: Id };
}

export interface LatelyEntry { uid: string; item: ItemSeedLike; at: number }
export interface KitLogDoc {
  v: number; memberId: MemberId;
  /** The newest 80, by uid. */
  items: Record<string, ItemSeedLike>;
  /** At most 5, newest first. */
  lately: LatelyEntry[];
}

export const emptyTrip = (id: string): TripDoc =>
  ({ v: V, id, claims: {}, briefed: {}, packed: {}, follow: {}, seenTo: 0, read: {} });

/** A stored trip with every map present: merges may have created it one key at a time. */
export const tripOf = (id: string, stored: Partial<TripDoc> | undefined): TripDoc => ({ ...emptyTrip(id), ...stored, id });
