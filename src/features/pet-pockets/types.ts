// Document shapes of pet-pockets (spec section 5.2). Fields marked "later" belong to parts that ship after v1; they
// are listed so that those parts slot in without a data migration.
import type { Deliver, ItemId, ThanksKind } from '@/kits/pet-goods-kit';
import type { OtterCall } from '@/kits/pet-otter-kit';

export type { Deliver, ItemId, OtterCall, ThanksKind };
export type MemberId = string;
/** epoch ms from now() */
export type ServerTime = number;
/** 'YYYY-MM-DD' */
export type LocalDay = string;

export interface ChirpDoc { from: MemberId; to: MemberId; call: OtterCall; at: ServerTime; re?: string }
export interface MeaningDoc { text: string; by: MemberId; at: ServerTime }

export type Slip =
  | { k: 'note'; text: string }
  | { k: 'coupon'; text: string }
  /** later */
  | { k: 'pointer'; module: string; refId: string; label: string; line?: string };
export type PaperKind = 'note' | 'coupon';

export interface ParcelDoc {
  from: MemberId;
  to: MemberId;
  /** 1..3; exactly 1 in v1 */
  slips: Slip[];
  wrap: ItemId;
  /** 'now' in v1 */
  deliver: Deliver;
  sentAt: ServerTime;
  /** later: the attached gift */
  giftId?: string;
}
export type ArrivalTrigger = 'now' | 'time' | 'rainy';
/** private to the receiver */
export interface OpenedDoc { arrivedAt: ServerTime; openedAt?: ServerTime; trigger: ArrivalTrigger; thanked?: ThanksKind }
/** private to the holder */
export interface KeptDoc {
  kind: 'note' | 'coupon' | 'pointer' | 'word';
  text: string;
  from: MemberId | 'otter';
  at: ServerTime;
  parcel?: string;
  lineId?: string;
  pinned?: true;
  cashedAt?: ServerTime;
  pointer?: { module: string; refId: string; label: string };
}
export interface JarLineDoc { by: MemberId; text: string; at: ServerTime; editedAt?: ServerTime }
export interface JarState { n: number; drawn: string[]; otterDrawn: string[]; last?: string; day?: LocalDay; count?: number }

/** private to that member */
export interface MeDoc {
  /** id of the newest partner chirp I have played */
  heard?: string;
  /** the day my kindness entry was logged */
  kindDay?: LocalDay;
  jar?: JarState;
  /** up to 3, most recent first */
  fav?: OtterCall[];
  seenIntro?: true;
}
export interface PrefsDoc { quietUntil?: ServerTime | null; menuClosedUntil?: ServerTime | null }

/** The one message on the `pet-pockets.live` channel. */
export interface LiveChirp { t: 'chirp'; id: string; call: OtterCall; at: ServerTime; re?: string }

/** A document reduced to what the pure rules need. */
export interface Row<T> { id: string; data: T }
