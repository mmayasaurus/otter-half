// Shapes of this module: cards and tags (spec 4.1), the jar (4.7, 4.8) and every document it writes (5).
import type { BlobId, LocalDay, MemberId } from '@/kits/us-common-kit';

export type { BlobId, LocalDay, MemberId };

export type Place = 'home' | 'out';
export type Cost = 'free' | 'low' | 'splurge';
export type Length = 'short' | 'evening' | 'day';
export type Energy = 'low' | 'medium' | 'high';
/** 'ours' is for couple-written cards only. */
export type Category =
  | 'cozy' | 'food' | 'make' | 'play' | 'outdoors' | 'culture' | 'explore' | 'move' | 'talk' | 'care' | 'ours';
export type DeckCategory = Exclude<Category, 'ours'>;

export const DECK_CATEGORIES = [
  'cozy', 'food', 'make', 'play', 'outdoors', 'culture', 'explore', 'move', 'talk', 'care',
] as const satisfies readonly DeckCategory[];
export const CATEGORIES: readonly Category[] = [...DECK_CATEGORIES, 'ours'];

export interface DateCard {
  /** 'd001', 'd002', …; never reused, never renumbered */
  id: string;
  title: string;
  how: [string, string];
  twist?: string;
  emoji: string;
  cat: DeckCategory;
  place: Place;
  cost: Cost;
  len: Length;
  energy: Energy;
  /** works with the two of you in different places, with only a call or messages */
  apart: boolean;
  /** works with the two of you together (false only for apart-only cards) */
  sameRoom: boolean;
  /** "Open to all" */
  access: boolean;
  /** kept so old matches and stamps still resolve; never dealt or drawn */
  retired?: boolean;
}

/** Any card a screen can show: a bundled one, or one the couple wrote. */
export interface Idea extends Omit<DateCard, 'cat'> {
  cat: Category;
  custom?: boolean;
}

export const MINUTES: Record<Length, number> = { short: 30, evening: 150, day: 360 };
export const LENGTH_RANK: Record<Length, number> = { short: 0, evening: 1, day: 2 };
export const COST_RANK: Record<Cost, number> = { free: 0, low: 1, splurge: 2 };
export const ENERGY_RANK: Record<Energy, number> = { low: 0, medium: 1, high: 2 };

export interface JarFilters {
  /** exact match unless 'any' */
  len: Length | 'any';
  /** "up to" */
  cost: Cost;
  /** "up to" */
  energy: Energy;
  place: Place | 'either';
  /** true: only apart-friendly cards. false: only cards that work in the same room */
  apart: boolean;
  /** 'deck' = "Surprise us" */
  pool: 'pile' | 'deck';
}
export const DEFAULT_FILTERS: JarFilters = {
  len: 'evening', cost: 'low', energy: 'medium', place: 'either', apart: false, pool: 'pile',
};

export type ClosedReason = 'reshaken' | 'shelved' | 'superseded' | 'replaced';
export type PickVia = 'overlap' | 'tide' | 'solo' | 'only-one';
export type DrawPhase =
  | { phase: 'closed'; reason: ClosedReason }
  | { phase: 'expired' }
  | { phase: 'ordering'; mineSealed: boolean; theirsSealed: boolean; waitingOnSync: boolean }
  | { phase: 'picked'; cardId: string; via: PickVia; bothFirst: boolean; soloBy?: MemberId }
  | { phase: 'no-overlap' };

// ------------------------------------------------------------------------------------------------ documents

/** us-dates.custom, id = 'c_' + newId() */
export interface CustomCardDoc {
  v: 1;
  title: string;
  how?: string;
  emoji: string;
  place: Place;
  cost: Cost;
  len: Length;
  energy: Energy;
  apart: boolean;
  cat: Category;
  by: MemberId;
  at: number;
  editedAt?: number;
  deletedAt?: number;
}

/** us-dates.pile, id = cardId. Created lazily; absent means all defaults. */
export interface PileDoc {
  v: 1;
  /** a deck top-up that won a draw */
  added?: 'jar';
  addedAt?: number;
  tucked?: boolean;
  tuckedAt?: number;
  /** total rounds wanted; default 1 */
  rounds?: number;
  againAt?: number;
}

/** us-dates.plans, id = planIdFor(cardId) */
export interface PlanDoc {
  v: 1;
  cardId: string;
  round: number;
  title: string;
  emoji: string;
  cat: Category;
  /** "planned for"; absent when the plan was only created by a direct stamp */
  day?: LocalDay;
  onCalendar?: boolean;
  offFeed?: boolean;
  fromDraw?: string;
  by: MemberId;
  at: number;
  cancelledAt?: number;
}

export interface Side {
  line?: string;
  photo?: BlobId;
  at: number;
}

/** us-dates.done, id = the same plan id */
export interface DoneDoc {
  v: 1;
  planId: string;
  cardId: string;
  round: number;
  title: string;
  emoji: string;
  cat: Category;
  day: LocalDay;
  /** who stamped, when */
  marks: Record<MemberId, number>;
  sides?: Record<MemberId, Side>;
  firstBy?: Record<MemberId, true>;
  offFeedBy?: Record<MemberId, true>;
  removedAt?: number;
}

/** us-dates.draws, id = newId() */
export interface DrawDoc {
  v: 1;
  by: MemberId;
  at: number;
  filters: JarFilters;
  relaxed: (keyof JarFilters)[];
  /** 1–3, already shuffled */
  cardIds: string[];
  shake: 0 | 1 | 2;
  /** the id of the first draw in a chain of reshakes */
  session: string;
  prev: string[];
  solo?: { by: MemberId; cardId: string; at: number };
  closedAt?: number;
  closedReason?: ClosedReason;
}

/** us-dates.scouts, id = newId() */
export interface ScoutDoc {
  v: 1;
  by: MemberId;
  ids: string[];
  note?: string;
  at: number;
}

/** A document with its id, as the logic works with it. */
export type Row<T> = T & { id: string };
