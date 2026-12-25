// Types, collection names, refs and numbers of Bottle Notes. No React, no side effects.
import type { MemberId, UsRef } from '@/kits/us-common-kit';
import type { Envelope } from '@/kits/us-seal-kit';

export type LocalDay = string; // 'YYYY-MM-DD'
export const FEATURE = 'us-bottles';

/** Envelopes: every bottle and every custom-capsule drop. Only the seal kit reads or writes it. */
export const NOTES = 'us-bottles.notes';
/** Unsent letters. Private to their author. */
export const DRAFTS = 'us-bottles.drafts';
/** My own filing state: letters I removed from my tin, and which notices this member has already sent. Private. */
export const MARKS = 'us-bottles.marks';
/** The couple's own open-when ideas and wishes. */
export const LABELS = 'us-bottles.labels';
/** One record per capsule. */
export const CAPSULES = 'us-bottles.capsules';
/** Year Capsule halves: sealed pairs. Only the seal kit reads or writes it. */
export const PARTS = 'us-bottles.capsuleParts';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const LIMITS = {
  text: 4000,
  counterFrom: 3600,
  caption: 120,
  photoEdge: 1600,
  label: 60,
  condMin: 2,
  cond: 50,
  leadMs: 5 * MINUTE,
  maxDays: 1826,
  autosaveMs: 600,
  groupSize: 9,
  pageSize: 30,
  tickMs: 30_000,
  readyLeadMs: 60 * MINUTE,
  readyWindowMs: 14 * DAY,
  removedMs: 30 * DAY,
  ideaText: 50,
  ideaStarter: 140,
  ideas: 60,
  answer: 1000,
  softWaxMs: 7 * DAY,
  sealCutoffMs: 24 * HOUR,
  seasonBefore: 14,
  seasonAfter: 45,
  capsuleTitle: 40,
  capsuleMaxDays: 3652,
  drops: 40,
  dropText: 1500,
} as const;

export type PaperId = 'sand' | 'kelp-lines' | 'tide-chart' | 'sea-glass' | 'sunrise' | 'night-cove' | 'postcard' | 'napkin';
export type RuleKind = 'now' | 'at' | 'key' | 'when';
/** `id` is a blob id. */
export type PhotoRef = { id: string; w: number; h: number; alt?: string };
/** A plain-JSON UsRef (an interface has no index signature, so it does not count as Json). */
export type RefLite = Pick<UsRef, 'module' | 'kind' | 'id' | 'title' | 'emoji'>;
export type ReplyTo = { id: string; label: string };

/** The sealed body. Never shown before opening, never in a notification or the feed. */
export type BottleBody = {
  v: 1;
  text: string;
  paper: PaperId;
  photo?: PhotoRef;
  from?: RefLite;
  re?: ReplyTo;
};

/** Envelope meta: on the outside, visible to both from the moment it is corked. At most 1 KB. */
export type BottleMeta = {
  k: 'note' | 'stash' | 'reply' | 'drop';
  rk: RuleKind;
  /** sticker id */
  st?: string;
  kd?: { id: string; title: string; emoji?: string };
  /** id of the letter replied to */
  re?: string;
  /** stash idea it was written from */
  li?: string;
  /** surprise: hidden until openable */
  su?: true;
  /** custom capsule id (k 'drop') */
  cap?: string;
};

export type Bottle = Envelope<BottleBody>;

const NO_META: BottleMeta = { k: 'note', rk: 'now' };
export function metaOf(e: Pick<Envelope<unknown>, 'meta'>): BottleMeta {
  return (e.meta as BottleMeta | undefined) ?? NO_META;
}
export const isDrop = (e: Pick<Envelope<unknown>, 'meta'>): boolean => metaOf(e).k === 'drop';

export type DraftRule =
  | { rk: 'now' }
  | { rk: 'at'; day: LocalDay; time: string; zone: 'mine' | 'theirs'; surprise?: boolean }
  | { rk: 'key'; keyDateId: string; surprise?: boolean }
  | { rk: 'when'; cond: string };

export type DraftIdea = { id: string; cond: string; starter?: string; starterDismissed?: true };

export type BottleDraft = {
  v: 1;
  text: string;
  paper: PaperId;
  sticker?: string | null;
  photo?: PhotoRef | null;
  /** the photo has been in a corked bottle: never delete the blob */
  photoSealed?: true | null;
  /** typed tag name */
  label?: string | null;
  rule?: DraftRule | null;
  idea?: DraftIdea | null;
  re?: ReplyTo | null;
  from?: RefLite | null;
  /** this is a drop for that custom capsule */
  cap?: string | null;
  touchedAt: number;
};

export type LetterMark = { v: 1; removedAt: number | null };
/** Kept in the same private collection under ids starting with 'n.': "this notice has gone out". */
export type NoticeMark = { v: 1; notedAt: number };

export type LabelIdea = {
  v: 1;
  /** the condition, without "open when" */
  text: string;
  starter?: string;
  by: MemberId;
  /** "one I'd love to open myself" */
  wish?: true;
  at: number;
  deletedAt?: number | null;
};

export type PromptKey = 'highlights' | 'hardest' | 'learned' | 'hope' | 'prediction' | 'future-us';
export type Call = 'yes' | 'sort-of' | 'not-quite';
export type Capsule = {
  v: 1;
  kind: 'year' | 'custom';
  title: string;
  emoji?: string;
  startDay: LocalDay;
  openDay: LocalDay;
  /** year capsules: the instant used as the pair's rule */
  openAt?: number;
  promptSet?: 1;
  createdBy: MemberId;
  createdAt: number;
  opened: { [member: MemberId]: number };
  /** did it come true? keyed by the prediction's author */
  calls?: { [member: MemberId]: Call };
  deletedAt?: number | null;
};
export type CapsuleRow = Capsule & { id: string };
export type CapsuleHalf = { v: 1; set: 1; answers: { [K in PromptKey]?: string }; photo?: PhotoRef };

export const noteRef = (id: string, label: string): UsRef => ({ module: FEATURE, kind: 'note', id, title: label, emoji: '💌' });
export const capsuleRef = (c: { id: string; title: string }): UsRef => ({ module: FEATURE, kind: 'capsule', id: c.id, title: c.title, emoji: '⏳' });

const path = (kind: string, id: string): string => `/${kind}/${encodeURIComponent(id)}`;
export const routes = {
  bay: '/',
  sent: '/sent',
  tin: '/tin',
  stash: '/stash',
  settings: '/settings',
  capsules: '/capsules',
  fresh: '/new',
  draft: (id: string) => path('draft', id),
  note: (id: string) => path('note', id),
  reply: (id: string) => path('reply', id),
  idea: (id: string) => path('idea', id),
  drop: (capsuleId: string) => path('drop', capsuleId),
  capsule: (id: string) => path('capsule', id),
};

/** Settings keys: my usual paper, and the couple's capsule day as 'MM-DD'. */
export const USUAL_PAPER = `${FEATURE}.paper`;
export const CAPSULE_DAY = `${FEATURE}.capsuleDay`;
