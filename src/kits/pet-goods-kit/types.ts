// Every public type of the goods kit. Lands first so features compile against the final names.
import type { ReactNode } from 'react';
import type { WearableId, WearSlot } from '@/kits/pet-otter-kit';

export type MemberId = string;
/** epoch ms from now() */
export type ServerTime = number;
/** 'YYYY-MM-DD' */
export type LocalDay = string;

// ── Catalog ────────────────────────────────────────────────────────────────────────────────────────────────
/** kebab-case [a-z0-9-], at most 36 chars */
export type ItemId = string;
export type ItemKind = 'wearable' | 'decor' | 'keepsake' | 'postcard' | 'keepstone' | 'blanket' | 'wrap';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'treasure';
export type ItemSource = 'starter' | 'market' | 'pearl-shelf' | 'voyage' | 'tide-pool' | 'season' | 'wrack'
  | 'loom' | 'build' | 'keystone' | 'welcome';
export type DecorZone = 'floor' | 'wall' | 'hang' | 'water' | 'rug' | 'shelf';
/** exactly one of the two, or the item is not sold */
export interface Price { shells?: number; pearls?: number }
/** id at most 12 chars; tint = palette id */
export interface Variant { id: string; name: string; tint: string }

export interface ItemDef {
  id: ItemId; kind: ItemKind; name: string; blurb: string; rarity: Rarity;
  set?: string; sources: ItemSource[];
  /** absent = never sold (all treasures, keepsakes, postcards, keepstones) */
  price?: Price;
  /** two-otter item; sold on the Pearl shelf */
  duo?: boolean;
  /** every instance is distinct (loom blankets); grants need a key */
  multi?: boolean;
  wearable?: { wearableId: WearableId; slot: WearSlot };
  decor?: { zone: DecorZone; w: number; h: number; animated?: boolean; sound?: 'chimes' | 'pebbles' | 'bell' };
  variants?: Variant[];
}
export interface SetDef { id: string; name: string; blurb: string; itemIds: ItemId[] }

// ── Inventory ──────────────────────────────────────────────────────────────────────────────────────────────
export type ItemMeta = Record<string, string | number>;
export interface OwnedItem {
  id: string; itemId: ItemId; owner: MemberId | 'raft'; variant?: string;
  acquiredAt: ServerTime; via: ItemSource | 'gift'; giftedBy?: MemberId; note?: string;
  /** set by the feature using this instance, e.g. 'holt' */
  inUse?: string;
  /** at most 8 keys, strings at most 140 chars */
  meta?: ItemMeta;
}
/** fresh = a document was created now */
export interface Granted extends OwnedItem { fresh: boolean }
export interface GrantOpts {
  to: MemberId | 'raft'; via: ItemSource;
  /** idempotency key for the event, e.g. 'voyage:<id>:find'; required when the item is `multi` */
  key?: string;
  variant?: string; meta?: ItemMeta;
  /** quiet = no local "new thing" toast */
  quiet?: boolean;
}
/** a patch for `meta`; null removes a key */
export type MetaPatch = Record<string, string | number | null>;

// ── Buying ─────────────────────────────────────────────────────────────────────────────────────────────────
/** for notifications and feed; default pet-cove */
export interface GoodsCtx { feature?: string; link?: string }
export type BuyFor = 'me' | 'raft' | 'gift';
export type BuyFail = 'funds' | 'owned' | 'needs-partner-ok' | 'offline' | 'not-for-sale' | 'unpaired';
export type BuyResult =
  | { ok: true; owned: OwnedItem[]; refundableUntil?: ServerTime }
  | { ok: false; reason: BuyFail; askId?: string };
export type PurchaseOpts = { variant?: string; for?: BuyFor; another?: boolean } & GoodsCtx;
export type PearlMode = 'open' | 'ask-first';
export interface Ask {
  id: string; by: MemberId; itemId: ItemId; variant?: string; for: 'me' | 'raft';
  pearls: number; at: ServerTime; state: 'open' | 'approved' | 'later' | 'withdrawn';
}

// ── Gifts and wishes ───────────────────────────────────────────────────────────────────────────────────────
export type Deliver = 'now' | { at: ServerTime } | 'rainy-day';
export type ThanksKind = 'paw-squeeze' | 'nose-boop' | 'happy-spin' | 'shell-clink';
export interface Gift {
  id: string; from: MemberId; to: MemberId; ownedIds: string[]; note?: string; wrap: ItemId; deliver: Deliver;
  sentAt: ServerTime;
  /** opaque, at most 80 chars, for the calling feature */
  ref?: string;
  /** 'sent' is the only state the sender ever gets */
  state: 'sent' | 'wrapped' | 'in-pocket' | 'opened';
  /** receiver's device only */
  openedAt?: ServerTime;
  thanked?: ThanksKind;
}
export interface GiftInput { to: MemberId; ownedIds: string[]; note?: string; wrap?: ItemId; deliver: Deliver; ref?: string }
export type GoodsErrorCode = 'unknown-item' | 'unpaired' | 'not-giftable' | 'too-many' | 'note-too-long' | 'bad-time'
  | 'daily-limit' | 'not-yours' | 'not-in-pocket' | 'key-required';

// ── Stall ──────────────────────────────────────────────────────────────────────────────────────────────────
/** 0 nobody has it, 1 one partner has a wearable, 2 fully owned */
export type Saturation = 0 | 1 | 2;
/** key: itemId or `${itemId}#${variant}` */
export type OwnershipIndex = ReadonlyMap<string, Saturation>;
export interface StallSlot {
  slot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; role: 'wearable' | 'decor' | 'recolour' | 'again';
  itemId: ItemId; variant?: string; price: Price;
}

// ── Art ────────────────────────────────────────────────────────────────────────────────────────────────────
export type PaletteId = 'driftwood' | 'kelp' | 'sand' | 'coral' | 'pearl' | 'storm' | 'lantern' | 'seaglass'
  | 'moss' | 'ember' | 'midnight' | 'reed' | 'shellpink' | 'slate' | 'foam' | 'sunwarm';
export type PaletteSlot = 'a' | 'b' | 'c' | 'd' | 'e';
export type Palette = Record<PaletteSlot, string>;
export type PrimitiveId = 'plank' | 'rope' | 'bulb' | 'cushion' | 'rug' | 'shelf' | 'plant' | 'shell' | 'stone'
  | 'glass' | 'feather' | 'button';
export type PatternId = 'none' | 'stripe' | 'dots' | 'wave' | 'check' | 'speckle' | 'ring' | 'weave';
export interface ArtLayer {
  p: PrimitiveId; v?: number; x: number; y: number; s?: number; r?: number; flip?: boolean;
  c?: PaletteSlot; c2?: PaletteSlot; pat?: PatternId;
}
export interface ArtRecipe { pal: PaletteId; layers: ArtLayer[]; anim?: 'sway' | 'glow' | 'bob' | 'twinkle' }

// ── Component props ────────────────────────────────────────────────────────────────────────────────────────
export interface ItemArtProps {
  itemId: ItemId; variant?: string;
  /** px, default 64 */
  size?: number;
  meta?: ItemMeta;
  /** default false; ignored under reduced motion */
  animate?: boolean;
  /** aria-hidden instead of an accessible name */
  decorative?: boolean;
  /**
   * 'square' (default) draws on a square. 'cells' crops decor to its own w : h footprint, `size` px wide, with the
   * edge that touches the room flush: bottom, or top for things that hang.
   */
  fit?: 'square' | 'cells';
  /** keepstones: the owned id, so each stone wears in its own places */
  wearSeed?: string;
  className?: string;
}
export interface ItemCardProps {
  itemId: ItemId; variant?: string;
  /** shows the "Yours" ribbon; a string replaces the ribbon text (e.g. "From you") */
  owned?: boolean | string;
  wished?: boolean;
  onPress?: () => void;
  footer?: ReactNode;
  /** default 'tile' */
  layout?: 'tile' | 'row';
  badge?: ReactNode;
  meta?: ItemMeta;
  className?: string;
}
export interface PriceTagProps { price: Price; affordable?: boolean; className?: string }
export interface RarityDotProps { rarity: Rarity; label?: boolean; size?: number; className?: string }
export interface WishButtonProps { itemId: ItemId; size?: number; className?: string }
export interface BuySheetProps {
  itemId: ItemId; variant?: string; open: boolean; onClose(): void; onDone?(result: BuyResult): void;
  allowFor?: BuyFor[]; ctx?: GoodsCtx;
}
export interface GiftSheetProps {
  open: boolean; onClose(): void;
  /** owned ids to start with */
  preset?: string[];
  onSent?(gift: Gift): void;
  /** opaque reference stored on the gift (named `giftRef` too, because React reserves `ref`) */
  ref?: string; giftRef?: string;
  ctx?: GoodsCtx;
}
export interface PocketTrayProps { onOpen?(gift: Gift): void; emptyHint?: boolean; compact?: boolean; className?: string }
export interface GiftRevealProps { giftId: string; open: boolean; onClose(): void; onUse?(owned: OwnedItem): void }
export interface AskCardProps { ask: Ask; ctx?: GoodsCtx; className?: string }
