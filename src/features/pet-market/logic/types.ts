// View types of the market (spec section 5). Catalog and inventory types are the goods kit's.
import type { ItemDef, ItemId } from '@/kits/pet-goods-kit';

export type MemberId = string;
/** 'YYYY-MM-DD' */
export type LocalDay = string;
export type Catalog = Readonly<Record<ItemId, ItemDef>>;
export type Who = MemberId | 'raft' | 'either';

/** pet-market.days/{day} — written with plain merges only. */
export interface MarketDay {
  day: LocalDay;
  /** who asked for a fresh table; one key per member, written once */
  fresh?: Record<MemberId, number>;
  /** ids on every table that was out this day */
  seen?: ItemId[];
}

export interface TableSlot { itemId: ItemId; variant?: string }

export type Availability =
  | { kind: 'unsold' } | { kind: 'pearl' } | { kind: 'staple' }
  | { kind: 'table'; page: number }
  | { kind: 'held'; by: ('me' | 'partner')[] }
  | { kind: 'away' };

export interface MarketCtx {
  today: LocalDay;
  /** tables out today, first table first */
  tables: TableSlot[][];
  staples: ItemId[];
  myWishes: ItemId[];
  partnerWishes: ItemId[];
  me: MemberId;
  partner: MemberId | null;
  online: boolean;
  wallet: { shells: number; pearls: number };
  /** `variant`: undefined = any form, null = the untinted form only, a string = that tint */
  owns(itemId: ItemId, who: Who, variant?: string | null): boolean;
}

export interface ItemActions {
  forMe: 'buy' | 'another' | 'owned' | 'no';
  forRaft: 'buy' | 'owned' | 'no';
  gift: 'yes' | 'no';
  heart: 'add' | 'remove' | 'no';
  /** why an otherwise valid buy is disabled */
  blocked?: 'offline' | 'funds' | 'away';
  /** Shells or Pearls short when blocked === 'funds' */
  short?: number;
  currency: 'shells' | 'pearls';
  price: number;
}

export type KeeperId = 'quill' | 'marigold';

export type DeliverChoice = 'now' | { at: number } | 'rainy-day';

/** Crash-safe gift write, kept in a private synced setting (spec 4.8). */
export interface PendingWrap {
  itemId: ItemId;
  variant?: string;
  note?: string;
  wrap?: ItemId;
  deliver: DeliverChoice;
  startedAt: number;
  ownedId?: string;
  /** it was on their list when I wrapped it */
  wish?: boolean;
}

/** A private "you wrapped this" mark (setting pet-market.wrapped). `wish` = it was on their list at the time. */
export interface WrappedMark { day: LocalDay; wish: boolean }
export type WrappedMarks = Record<ItemId, WrappedMark>;
