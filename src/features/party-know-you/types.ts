// Shapes of Know Your Otter: cards, session steps, and the documents this module owns.
import type { Card } from '@/kits/party-deck-kit';
import type { PartySession, Sealed } from '@/kits/party-play-kit';

export const MODULE_ID = 'party-know-you';
export const COLL = {
  coral: 'party-know-you.coral',
  rounds: 'party-know-you.rounds',
  my: 'party-know-you.my',
  aside: 'party-know-you.aside',
} as const;

export type AreaId = 'food' | 'comforts' | 'childhood' | 'habits' | 'favourites' | 'peeves' | 'dreams' | 'fears'
  | 'play' | 'us';
export type OptId = 'a' | 'b' | 'c' | 'd';
export type AnyOpt = OptId | 'other';
export type Family = 'me' | 'us';
export type KyMode = 'both-ways' | 'about-us';

/** An answer or a guess. `text` belongs to a typed "Something else" answer only. */
export interface KyPick { opt: AnyOpt; text?: string }
/** What the Reef shows: the option label or the typed text, captured at reveal time. */
export interface KyShown { opt: AnyOpt; text: string }

export interface KyQuestion {
  family: Family;
  /** The question, second person, at most 90 characters. */
  text: string;
  /** Noun-phrase label for the Reef, at most 48 characters. */
  reef: string;
  /** 'who' (About Us only) = [name of m0, name of m1, 'Both of us', 'Neither of us'] as a, b, c, d. */
  options: string[] | 'who';
  /** Bottles only: deck-kit owns a bottle's category, so its reef area travels in the payload. */
  area?: AreaId;
}
export type KyCard = Card<KyQuestion>;

export interface KyConfig { v: 1; family: Family; length: number; swim: boolean }
export interface KyStep { cardId: string; source: 'pack' | 'custom' | 'ours' | 'saved' | 'wildcard' | 'reask'; authorId?: string }
export interface KyTotals { answers: number; pieces: number; inSync: number; discoveries: number; twins: number }
export type KyAreas = Partial<Record<AreaId, number>>;
export type KySummary = KyTotals & { areas: KyAreas };
export type KySession = PartySession<KyConfig, KyStep, KySummary>;
export type KyEntry = Sealed<KyPick, KyPick>;

export interface KyView { opt: AnyOpt; text: string; note?: string }

/** party-know-you.coral/<subject>.<cardId> */
export interface KyCoral {
  v: 1;
  area: AreaId;
  family: Family;
  cardId: string;
  cardRev: number;
  /** The card's reef label, captured at reveal time. */
  q: string;
  /** Member id, or 'us'. */
  subject: string;
  sessionId: string;
  step: number;
  /** max(sealedAt) of the step's entries. */
  at: number;
  /** Bottle. */
  custom?: { authorId: string };
  answer?: KyShown | null;
  note?: string | null;
  /** The partner's guess; absent when none was made. */
  guess?: KyShown | null;
  /** true = in sync, false = new discovery, unset = shared. */
  known?: boolean;
  /** Family 'us', by member id. */
  views?: Record<string, KyView> | null;
  /** Set only when both views exist. */
  twin?: boolean;
  /** The answer this coral replaced (Us: "A / B" joined). */
  prev?: { text: string; at: number } | null;
  removed?: boolean;
}

/** party-know-you.rounds/<sessionId>: claim and history row. */
export interface KyRound {
  v: 1;
  mode: KyMode;
  committedBy: string;
  committedAt: number;
  /** Live steps resolved. */
  questions: number;
  totals: KyTotals;
  areas: KyAreas;
}

/** `answer: null` = skip. */
export interface KyDraft { answer: KyPick | null; prediction?: KyPick; note?: string }
export interface KySettled { shells: number; pearls: number; bondXp: number; capped: boolean }
/** party-know-you.my/<sessionId>.<memberId>, private to its author. */
export interface KyMine {
  v: 1;
  /** By step index. Boxed in a one-item array: a merge patch would strip the null of a skip out of a bare object,
   *  and would mix an old typed answer into a newly picked option. */
  drafts?: Record<string, [KyDraft]>;
  watched?: number[];
  /** Coral ids whose keepsake I saved. */
  kept?: Record<string, true>;
  settled?: KySettled;
}

/** party-know-you.aside/<sessionId>.<step> */
export interface KyAside { cardId: string }

export const OTHER_LABEL = 'Something else';
export const ANSWER_MAX = 40;
export const MIN_ROUND = 2;
export const MAX_ROUND = 7;
export const QUICK_LENGTH = 2;
export const FULL_LENGTH = 5;
export const LAUNCH_LENGTH = 3;
