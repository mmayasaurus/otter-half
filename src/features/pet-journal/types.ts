// The documents of Reed Notes (spec section 5) and the rows the screens read.
export type MemberId = string;
/** 'YYYY-MM-DD' */
export type LocalDay = string;
/** ISO week key, '2026-W52' */
export type Round = string;
export type ShelfId = 'morning' | 'night' | 'settle' | 'lift' | 'inward' | 'big' | 'us';
export type PageKind = 'prompt' | 'free' | 'one' | 'rinse';
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Prompt { id: string; shelf: ShelfId; also?: ShelfId[]; text: string; lines: 1 | 2 | 3; leads: string[] }

/** `pet-journal.pages.<YYYY-MM>`, id = newId(). PRIVATE, and never revealed: showing a page writes a copy. */
export interface Page {
  v: 1;
  kind: PageKind;
  day: LocalDay;
  at: number;
  promptId?: string;
  shelf?: ShelfId;
  /** the question as it was worded then */
  ask?: string;
  /** prompt: 1 to 3 · one: [thing, because?] */
  lines?: string[];
  title?: string;
  body?: string;
  tags: string[];
  /** present while a shown copy exists */
  shownAt?: number;
  careId?: string;
  editedAt?: number;
  quiet?: true;
  /** at most 6 */
  kept?: KeptReply[];
}
export interface PageRow extends Page { id: string; pending: boolean }

export type ReplyKind = 'paw' | 'line' | 'ask';
export interface KeptReply { kind: ReplyKind; paw?: string; askId?: string; text?: string; at: number }

/** `pet-journal.shown`, id = the page's id. Shared; written and deleted by its author only. */
export interface ShownPage {
  v: 1;
  by: MemberId;
  kind: PageKind;
  day: LocalDay;
  promptId?: string;
  ask?: string;
  lines?: string[];
  title?: string;
  body?: string;
  shownAt: number;
}
export interface ShownRow extends ShownPage { id: string; pending: boolean }

export interface Tide { text: string; why?: string }
export type Things = [Tide, Tide, Tide];
/** `pet-journal.rounds`: '<round>.<memberId>' sealed or shared · '<round>.<memberId>.own' PRIVATE */
export interface TideSet {
  v: 1;
  by: MemberId;
  round: Round;
  day: LocalDay;
  at: number;
  mode: 'sealed' | 'own';
  /** index 2 is about the partner; empty text allowed at 0 or 1 */
  things: Things;
  careId?: string;
  kept?: KeptReply[];
}
/** What the rules need to know about a set; also true of a partner's set that is still sealed. */
export interface RoundDocView { id: string; round: Round; mode: 'sealed' | 'own'; at: number; open: boolean; locked: boolean; pending: boolean }
/** `set` is null while the partner's is sealed. */
export interface SetRow extends RoundDocView { by: MemberId; set: TideSet | null }

/** `pet-journal.replies`, id = '<targetId>.<kind>'. Shared. */
export interface Reply {
  v: 1;
  target: string;
  from: MemberId;
  kind: ReplyKind;
  paw?: string;
  text?: string;
  askId?: string;
  at: number;
  reply?: { kind: 'thanks' | 'answer' | 'in-person'; text?: string; at: number };
}
export interface ReplyRow extends Reply { id: string }

/** `pet-journal.prefs`, id = memberId. Shared, so a partner's setup can offer "same day". null = no day for now */
export interface TidePrefs { v: 1; tideDay: Weekday | null }

export const LIMITS = {
  line: 280, lineCountFrom: 240, more: 4000, title: 60, body: 8000, bodyCountFrom: 7500,
  one: 140, tide: 200, reply: 140, answer: 280, tag: 20, tags: 5, kept: 6,
} as const;
