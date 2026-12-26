// Stored document shapes (spec section 5.2) and the collection names. Internal to the kit.
import type { ItemId, ItemMeta, ItemSource, MemberId, Price, ServerTime, ThanksKind } from '../types';

export const COLL = {
  owned: 'pet-goods-kit.owned',
  gifts: 'pet-goods-kit.gifts',
  pocket: 'pet-goods-kit.pocket',
  wishes: 'pet-goods-kit.wishes',
  asks: 'pet-goods-kit.asks',
  flags: 'pet-goods-kit.flags',
} as const;
export const PENDING_KEY = 'pet-goods-kit.pending';
/** device storage: things handed out here that the server has not confirmed yet */
export const GRANTS_KEY = 'pet-goods-kit.grants';

export interface OwnedDoc {
  itemId: ItemId; owner: MemberId | 'raft'; variant?: string;
  acquiredAt: ServerTime; via: ItemSource | 'gift'; origVia?: ItemSource;
  /** when it first came aboard, kept when it is given away; the stall counts with it */
  since?: ServerTime;
  /** idempotency key of the granting event */
  key?: string;
  giftedBy?: MemberId; note?: string;
  /** gift id; kept for good */
  wrappedIn?: string;
  /** bought to give, not yet sent */
  stash?: true;
  /** purchase in flight; invisible */
  hold?: { by: MemberId; at: ServerTime };
  /** what was spent (for refunds later) */
  paid?: Price;
  /** the key the wallet was paid with: undoes a purchase that was cut short, and serves refunds later */
  payKey?: string;
  /** the twin instance of a duo wearable */
  pair?: string;
  inUse?: string; meta?: ItemMeta;
}
export interface GiftDoc {
  from: MemberId; to: MemberId; ownedIds: string[]; note?: string; wrap: ItemId;
  deliver: 'now' | { at: ServerTime } | 'rainy-day'; sentAt: ServerTime; ref?: string;
  thanks?: { kind: ThanksKind; at: ServerTime };
}
/** private to the receiver */
export interface PocketDoc { arrivedAt: ServerTime; openedAt?: ServerTime; trigger: 'now' | 'time' | 'rainy' }
export interface WishDoc { by: MemberId; itemId: ItemId; at: ServerTime; grantedBy?: string; grantedAt?: ServerTime }
export interface AskDoc {
  by: MemberId; itemId: ItemId; variant?: string; for: 'me' | 'raft'; pearls: number; at: ServerTime;
  state: 'open' | 'approving' | 'approved' | 'later' | 'withdrawn';
  stateBy?: MemberId; stateAt?: ServerTime; ownedIds?: string[];
}
export interface FlagDoc { at: ServerTime }
export interface PendingMarker { ids: string[]; phase: 'intent' | 'spent'; at: ServerTime; payKey?: string }

/** A document as the pure functions see it: its id and its data. */
export interface Row<T> { id: string; data: T }

export const MINUTE = 60_000;
export const DAY_MS = 86_400_000;
export const HOLD_TTL = 10 * MINUTE;
export const ASK_LAPSE = 14 * DAY_MS;
export const ASK_LATER_SHOWN = DAY_MS;
export const RAINY_MAX_WAIT = 30 * DAY_MS;
export const WISH_GRANTED_KEEP = 30 * DAY_MS;
export const MAX_GIFT_ITEMS = 3;
export const MAX_GIFTS_PER_DAY = 3;
export const MAX_NOTE = 140;
export const MAX_WISHES = 3;
export const MAX_OPEN_ASKS = 3;
export const POCKET_SIZE = 3;
