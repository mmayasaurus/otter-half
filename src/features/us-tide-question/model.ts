// Tide Question — types, collection names, ids, refs and constants. No runtime imports: everything here is
// safe to load from the manifest, the widget and unit tests.
import type { AnswerForm, AnswerValue, Depth, Prompt } from '@/kits/us-prompt-kit';
import type { UsRef } from '@/kits/us-common-kit';

export type MemberId = string;
/** 'YYYY-MM-DD', the calendar date a person sees on their own phone. Sorts as a string. */
export type LocalDay = string;

export const FEATURE = 'us-tide-question';
export const DAYS = 'us-tide-question.days';
export const ANSWERS = 'us-tide-question.answers';
export const DRAFTS = 'us-tide-question.drafts';

export const SET_DELIVER_AT = 'us-tide-question.deliverAt';
export const SET_INVITE = 'us-tide-question.invite';
export const SET_INTRO_SEEN = 'us-tide-question.introSeen';

export const MAX_SWAPS = 3;
export const ASHORE_DAYS = 7;
export const TEXT_MAX = 1000;
export const FINISH_MAX = 200;
export const NOTE_MAX = 280;
export const TEASER_MAX = 16;
export const DRAFT_DEBOUNCE_MS = 600;
export const PEARL_WINDOW_MS = 12 * 3_600_000;
export const SWIM_SPACING = 3;
export const PAGE_SIZE = 30;
export const ROLLOVER_CHECK_MS = 60_000;
export const PAIR_MOMENT_WINDOW_MS = 48 * 3_600_000;
export const MILESTONES: readonly number[] = [10, 25, 50, 100, 200, 365, 500, 750, 1000];
export const V1_FORMS: readonly AnswerForm[] = ['text', 'pick-one', 'this-or-that', 'slider', 'emoji', 'finish'];
export const DEPTH_NAMES: Record<number, string> = { 1: 'Splash', 2: 'Wade', 3: 'Swim', 4: 'Dive' };

/** "This member has an answer in for prompt `p`." Public, so lists and rewards never read sealed bodies. */
export interface Mark {
  p: string;
  at: number;
  on: LocalDay;
  early?: true;
  inPerson?: true;
  waved?: true;
  /** set when the answer was taken back after opening and written again (it lives in an attempt pair) */
  redo?: true;
  /** my partner's answer was already in when I sealed this one, so I told them that both are */
  second?: true;
}

/** `us-tide-question.days`, id = the day key. Shared by both partners; the index every list reads. */
export interface TideDay {
  v: 1;
  day: LocalDay;
  /** written ONLY with compare-and-set (create, swap, repair) */
  promptId: string;
  /** snapshot at deal time (may hold the kit's {partner} / {me} tokens) */
  promptText: string;
  form: AnswerForm;
  depth: Depth;
  source: 'pack' | 'custom';
  /** prompt ids swapped away, at most 3, never who */
  passed: string[];
  answered: Partial<Record<MemberId, Mark | null>>;
  /** when each member opened the reveal */
  seen: Partial<Record<MemberId, number>>;
  /** set once, compare-and-set */
  pairedAt?: number;
  /** set with pairedAt; unique across docs when non-null */
  pearlDay?: LocalDay | null;
  milestone?: number;
  starred: Partial<Record<MemberId, true | null>>;
  /** "We talked about it" for in-person answers */
  talkedAt?: number;
}

/** The sealed body: the `T` of useSealedPair<TideAnswer>. */
export interface TideAnswer {
  v: 1;
  promptId: string;
  form: AnswerForm | 'in-person';
  /** the prompt kit's AnswerValue; null for in-person */
  value: AnswerValue | null;
  /** human-readable copy of the answer at answer time, so history renders even if a prompt is reworded */
  label: string;
}

export interface SetAside {
  promptId: string;
  promptText: string;
  label: string;
  text: string;
  at: number;
}

/** `us-tide-question.drafts`, id = `{dayId}.{memberId}`. PRIVATE to its author, never revealed. */
export interface TideDraft {
  v: 1;
  day: LocalDay;
  promptId: string;
  value?: AnswerValue | null;
  teaser?: string | null;
  drifted?: true | null;
  setAside?: SetAside | null;
  /** the displaced-answer note was dismissed */
  setAsideSeen?: true | null;
  /** my first answer to this question was thanked for; answering it again later is not */
  paid?: true | null;
}

export type Phase = 'fresh' | 'theirs-only' | 'theirs-sent' | 'mine-only' | 'mine-sent' | 'ready' | 'open';
export type Shelf = 'today' | 'early' | 'hidden' | 'ready' | 'ashore' | 'driftwood' | 'history';

export type DealFields = Pick<TideDay, 'promptId' | 'promptText' | 'form' | 'depth' | 'source'>;

export function dealFields(p: Pick<Prompt, 'id' | 'text' | 'form' | 'depth'>): DealFields {
  return { promptId: p.id, promptText: p.text, form: p.form, depth: p.depth, source: 'pack' };
}

export function newDay(dayId: LocalDay, p: Pick<Prompt, 'id' | 'text' | 'form' | 'depth'>): TideDay {
  return { v: 1, day: dayId, ...dealFields(p), passed: [], answered: {}, seen: {}, starred: {} };
}

/** Replace every character outside [A-Za-z0-9_-] with '-'. */
export function slug(s: string): string {
  return s.replace(/[^A-Za-z0-9_-]/g, '-');
}

function hash32(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

const PROMPT_PART_MAX = 26;

/**
 * The sealed pair's id: the day plus the prompt, so answers to two different prompts can never unseal each
 * other. The seal kit allows 1–40 characters of [A-Za-z0-9_-] (no dots), hence '_' as the joint and the cap;
 * a prompt id too long to fit keeps its head and gains a short hash so two long ids cannot collide.
 */
export function pairIdOf(dayId: LocalDay, promptId: string): string {
  const s = slug(promptId);
  const part = s.length <= PROMPT_PART_MAX ? s : `${s.slice(0, PROMPT_PART_MAX - 8)}-${hash32(promptId).padStart(7, '0')}`;
  return `${dayId}_${part}`;
}

/** How often one answer can be taken back and written again; the seal kit keeps a tombstone per attempt. */
export const MAX_REDO = 35;

/**
 * Where attempt `gen` of an answer lives. 0 is the pair itself. A taken-back answer leaves a tombstone there, so
 * the next attempt goes into a pair of its own ('-r', '-r2', …) and is released at once.
 */
export function attemptPairId(dayId: LocalDay, promptId: string, gen: number): string {
  const base = pairIdOf(dayId, promptId);
  if (gen <= 0) return base;
  return `${base}-r${gen === 1 ? '' : Math.min(gen, MAX_REDO).toString(36)}`;
}

export const draftIdOf = (dayId: LocalDay, member: MemberId): string => `${dayId}.${member}`;

export function dayRef(dayId: LocalDay, promptText: string): UsRef {
  return { module: FEATURE, kind: 'day', id: dayId, title: promptText, emoji: '🐚' };
}
export function answerRef(dayId: LocalDay, member: MemberId, promptText: string): UsRef {
  return { module: FEATURE, kind: 'answer', id: `${dayId}.${member}`, title: promptText, emoji: '🐚' };
}
export function milestoneRef(n: number): UsRef {
  return { module: FEATURE, kind: 'milestone', id: `together-${n}`, title: `${n} questions answered together`, emoji: '🐚' };
}

export const dayPath = (dayId: LocalDay): string => `/day/${dayId}`;

export const notifyKeys = {
  in: (dayId: LocalDay, member: MemberId): string => `us-tide-question:in:${dayId}:${member}`,
  ready: (dayId: LocalDay): string => `us-tide-question:ready:${dayId}`,
  ahead: (dayId: LocalDay, member: MemberId): string => `us-tide-question:ahead:${dayId}:${member}`,
};
