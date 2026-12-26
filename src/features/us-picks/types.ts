// Fair Pick: the data model (spec 5) and the numbers (spec 4.1). Nothing here runs.
import type { LocalDay, MemberId, UsRef } from '@/kits/us-common-kit';

export type { LocalDay, MemberId, UsRef };
export const FEATURE = 'us-picks';
export const PICKS = 'us-picks.picks';
export const VOTES = 'us-picks.votes';
export const RANKS = 'us-picks.ranks';
export const SETS = 'us-picks.sets';
export const SLIPS = 'us-picks.slips';
export const HIDDEN = 'us-picks.hidden';

export const OPTIONS_MAX = 16;
export const POOL_MAX = 100;
export const SET_MAX = 24;
export const HANDFUL = 8;
export const FAVOURITES_PER_HANDFUL = 2;
export const TITLE_MAX = 60;
export const QUESTION_MAX = 80;
export const SET_NAME_MAX = 40;
export const LOCK_DELAY_MS = 4_000;
export const SETTLE_MS = 400;
export const DRIFT_MS = 48 * 3_600_000;
export const REPEAT_DAYS = 5;
export const FAVOURITE_DAYS = 120;
export const PAID_PER_DAY = 3;
export const CREDIT_WINDOW_MS = 14 * 86_400_000;
export const PUT_AWAY_DAYS = 30;

/** 'o01' … 'o16': the place in chip order when the pick was made. */
export type OptId = string;
/** 'rank' and 'turn' belong to phase 2 (spec 4.13): the stored shape already has room for them. */
export type Mode = 'swipe' | 'strike' | 'tide' | 'rank' | 'turn';
export type Stage = 'swipe' | 'runoff' | 'none' | 'list' | 'strike' | 'choose' | 'tide' | 'rank' | 'turn';
export type Via = 'match' | 'overlap' | 'overlap-tide' | 'near' | 'chosen' | 'tide' | 'tide-choice' | 'solo' | 'turn';
export type Tool = 'coin' | 'wheel' | 'clams';
/** The modes the start screen offers. */
export type OpenMode = 'swipe' | 'strike' | 'tide';

export interface Option { title: string; emoji?: string; hint?: string; src?: string }

export interface PickResult {
  winner: OptId;
  via: Via;
  at: number;
  by?: MemberId;
  bothFirst?: boolean;
  runnerUp?: OptId;
  margin?: number;
}
export interface Tide { tool: Tool; best3?: boolean; spunAt?: number; spunBy?: MemberId; rounds?: OptId[]; slot?: number }

/** us-picks.picks, id = newId(). Shared. */
export interface PickDoc {
  v: 1;
  question: string;
  emoji: string;
  mode: Mode;
  stage: Stage;
  status: 'open' | 'decided' | 'shelved';
  options: Record<OptId, Option>;
  /** creation order; the basis of every seeded draw */
  order: OptId[];
  by: MemberId;
  createdAt: number;
  /** last change of stage or of a half */
  movedAt: number;
  deckId?: string;
  setId?: string;
  from?: UsRef;
  /** "my half is in", per stage */
  halves?: Partial<Record<Stage, Record<MemberId, number>>>;
  finalists?: OptId[];
  near?: boolean;
  strike?: { lister: MemberId; striker: MemberId; struck?: OptId[]; struckBy?: MemberId | 'tide' };
  tide?: Tide;
  result?: PickResult;
  redoOf?: string;
  redoneBy?: string;
  nextId?: string;
  shelvedAt?: number;
  deletedAt?: number;
  lastNonce?: string;
}
export type Pick = PickDoc & { id: string };

export interface SetOption { title: string; emoji?: string; src?: string; at: number }
/** us-picks.sets, id = newId(). Shared. Options are a map so that both partners can edit at once. */
export interface SetDoc {
  v: 1;
  name: string;
  emoji: string;
  question: string;
  mode: Mode;
  options: Record<string, SetOption>;
  last?: { title: string; at: number; pickId: string };
  usedAt?: number;
  by: MemberId;
  createdAt: number;
  deletedAt?: number;
}
export type SavedSet = SetDoc & { id: string };

/** us-picks.hidden, id = deck card id. Shared, and nowhere says whose idea it was. */
export interface HiddenDoc { v: 1; at: number }

/** us-picks.slips, id = `${pickId}.${memberId}`. PRIVATE. */
export interface SlipDoc {
  v: 1;
  /** "Maybe" swipes, until my half locks */
  maybes?: Record<OptId, true>;
  /** a strike or choose selection kept while offline */
  held?: OptId[];
  seenAt?: number;
  creditDay?: LocalDay;
  paid?: boolean;
}

export interface DraftChip { title: string; emoji?: string; src?: string; on: boolean }
export interface Draft { question: string; pool: DraftChip[]; mode?: Mode; tool?: Tool; best3?: boolean; theyList?: boolean; origin?: string }
/** us-picks.slips, id = `draft.${memberId}`. PRIVATE. */
export interface DraftSlip { v: 1; draft: Draft; at: number }

export interface DeckCard {
  /** '<deck>-001', never reused or renumbered */
  id: string;
  title: string;
  emoji: string;
  hint: string;
  /** can be done while you are in two places; default true */
  apart?: boolean;
  retired?: boolean;
}
export interface DeckMeta { id: string; title: string; emoji: string; question: string; mode: OpenMode; no: string }
export interface Deck extends DeckMeta { cards: DeckCard[] }

export interface PickCtx { me: MemberId; partner: MemberId | null; now: number; nonce: string }

export type PickAction =
  | { type: 'match'; id: OptId; matches: readonly OptId[] }
  | { type: 'solo'; id: OptId }
  | { type: 'resolve-swipe'; main: readonly OptId[]; near: readonly OptId[] }
  | { type: 'resolve-runoff'; a: readonly OptId[]; b: readonly OptId[] }
  | { type: 'near'; id: OptId }
  | { type: 'not-tonight' }
  | { type: 'tide-pick' }
  | { type: 'list'; options: readonly Option[] }
  | { type: 'swap-roles' }
  | { type: 'strike'; ids: readonly OptId[] }
  | { type: 'tide-strike' }
  | { type: 'choose'; id: OptId }
  | { type: 'tide-choose' }
  | { type: 'clam'; slot: number; redoOf?: string }
  | { type: 'shelve'; nextId?: string }
  | { type: 'restore' };
