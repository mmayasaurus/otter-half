// Types, collection names, limits, refs and in-feature routes of the Calendar (spec sections 4, 4.12 and 5).
import type { MemberId, UsRef, Who } from '@/kits/us-common-kit';
import type { LocalDay, RepeatRule } from '@/kits/us-plan-kit';

export type { LocalDay, MemberId, UsRef, Who };
export type Clock = string;
export type Rule = Extract<RepeatRule, { mode: 'schedule' }>;

export const FEATURE = 'us-calendar';
export const EVENTS = 'us-calendar.events';
export const EXCEPTIONS = 'us-calendar.exceptions';
export const SOMEDAY = 'us-calendar.someday';
export const PREP = 'us-calendar.prep';
export const SURPRISES = 'us-calendar.surprises';
export const SLOTS = 'us-calendar.slots';
export const SENT = 'us-calendar.sent';

export const TITLE_MAX = 80;
export const PLACE_MAX = 80;
export const NOTES_MAX = 2000;
export const IDEA_NOTE_MAX = 280;
export const SPAN_MAX_DAYS = 60;
export const REMIND_MAX = 3;
export const DEFAULT_DURATION_MIN = 60;
export const EXPAND_CAP = 400;
export const AGENDA_PAGE_DAYS = 60;
export const AGENDA_MAX_DAYS = 730;
export const AGENDA_EARLIER_DAYS = 30;
export const AGENDA_EARLIER_MAX = 365;
export const OUTCOME_WINDOW_DAYS = 14;
export const DIGEST_QUIET_MS = 120_000;
export const RUNNER_TICK_MS = 60_000;
export const ALLDAY_REMIND_CLOCK: Clock = '09:00';
export const SOMEDAY_MAX = 200;
export const PREP_MAX = 12;
export const STEPS_MAX = 12;
export const SLOT_TEXT_MAX = 500;
export const DRESS_MAX = 40;
export const HINT_MAX = 60;
export const DATE_TITLE_MAX = 60;
export const DRAG_HOLD_MS = 250;
export const LEDGER_KEEP_DAYS = 60;
export const PURGE_DAYS = 90;
export const FIRST_DAY: LocalDay = '1970-01-01';
export const LAST_DAY: LocalDay = '2100-12-31';

export const TIMED_OFFSETS = [0, 10, 30, 60, 120, 1440, 10080] as const;
export const ALLDAY_OFFSETS = [0, 1440, 2880, 10080] as const;
export const HEADS_UP_CHOICES = [30, 14, 7, 3, 1] as const;
export const HEADS_UP_DEFAULT = [7, 1];

export const SETTING = {
  view: 'us-calendar.view',
  defaultRemind: 'us-calendar.defaultRemind',
  cheered: 'us-calendar.cheered',
  lastSweep: 'us-calendar.lastSweep',
  headsUp: 'us-calendar.headsUp',
} as const;

export type EventKind = 'plain' | 'date' | 'trip';

/** Per-occurrence state: on the event for a one-off, on the exception document for a series occurrence. */
export interface OccState {
  outcome?: { yes?: Partial<Record<MemberId, number>> | null; no?: { by: MemberId; at: number } | null } | null;
  happenedAt?: number | null;
  keptAt?: number | null;
  memorySentAt?: number | null;
  packingSentAt?: number | null;
  dismissed?: Partial<Record<MemberId, true>> | null;
}

export interface SurpriseMark {
  by: MemberId;
  keep: 'hours' | 'day';
  dress?: string;
  hint?: string;
  revealedAt?: number;
  seenAt?: number;
}

/** The fields a person edits. A cleared optional field is merged as `null`. */
export interface EventFields {
  title: string;
  kind: EventKind;
  who: Who;
  emoji?: string | null;
  allDay: boolean;
  day: LocalDay;
  endDay?: LocalDay | null;
  start?: Clock | null;
  end?: Clock | null;
  tz?: string | null;
  place?: string | null;
  notes?: string | null;
  remind?: number[] | null;
  remindWho?: Who | null;
}

export interface CalEvent extends EventFields, OccState {
  v: 1;
  repeat?: Rule | null;
  /**
   * What a plan's first day was called before the plan began (or stopped) repeating: 'event' for a former one-off, a
   * rule day for what is left of a series. That occurrence keeps its old ref, so its comments and its keepsake stay
   * with it, and its state stays on this document.
   */
  firstRef?: 'event' | LocalDay | null;
  from?: UsRef | null;
  fromSomeday?: string | null;
  surprise?: SurpriseMark | null;
  deletedAt?: number | null;
  deletedBy?: MemberId | null;
}

export type OccPatch = Partial<EventFields>;

export interface CalException extends OccState {
  v: 1;
  eventId: string;
  occDay: LocalDay;
  cancelled?: true | null;
  patch?: OccPatch | null;
  deletedAt?: number | null;
}

export interface SomedayIdea {
  v: 1;
  title: string;
  emoji?: string | null;
  note?: string | null;
  who?: Who | null;
  from?: UsRef | null;
  pos: string;
  addedBy: MemberId;
  scheduledAs?: string | null;
  scheduledOn?: LocalDay | null;
  deletedAt?: number | null;
}

export interface PrepItem {
  v: 1;
  t: 'item';
  dateId: string;
  text: string;
  by: MemberId;
  doneFor?: LocalDay | null;
  doneBy?: MemberId | null;
  /** courtesy filter: shown to this member only */
  only?: MemberId | null;
  deletedAt?: number | null;
}
export interface SlotIndex {
  v: 1;
  t: 'slot';
  dateId: string;
  occ: LocalDay;
  by: MemberId;
  env: string;
}
export type PrepDoc = PrepItem | SlotIndex;
// A type alias (not an interface) so it is assignable to the seal kit's Json body.
export type SlotBody = { text: string; sticker?: string };

export interface SurpriseStep { id: string; text: string; done: boolean }
export interface SurprisePlan {
  v: 1;
  title: string;
  kind: EventKind;
  emoji?: string | null;
  /** the real times; the shared event only holds the keep-free ones */
  day: LocalDay;
  endDay?: LocalDay | null;
  allDay: boolean;
  start?: Clock | null;
  end?: Clock | null;
  tz?: string | null;
  place?: string | null;
  notes?: string | null;
  from?: UsRef | null;
  steps?: SurpriseStep[] | null;
}

export interface SentMark { at: number; shown?: true; closed?: true }

/** A stored row, stripped of what the logic does not need. */
export interface Row<T> { id: string; data: T; pending?: boolean; createdAt?: number }

/** One occurrence of an event as people see it. */
export interface Occ {
  /** `eventId` for a one-off, `eventId.occDay` for a series occurrence */
  key: string;
  eventId: string;
  /** the original rule day; null for a one-off */
  occDay: LocalDay | null;
  /** its state lives on the event itself: a one-off, or the first day of a former one-off */
  own: boolean;
  /** the rule day in its ref; null when its ref is the event's (see `CalEvent.firstRef`) */
  refDay: LocalDay | null;
  /** it has its own changes for this day */
  changed: boolean;
  title: string;
  emoji?: string;
  kind: EventKind;
  who: Who;
  allDay: boolean;
  day: LocalDay;
  endDay: LocalDay;
  start?: Clock;
  end?: Clock;
  tz?: string;
  place?: string;
  notes?: string;
  remind: number[];
  remindWho: Who;
  repeat?: Rule;
  from?: UsRef;
  fromSomeday?: string;
  surprise?: SurpriseMark;
  state: OccState;
  pending: boolean;
}

export const KIND_EMOJI: Record<EventKind, string> = { plain: '', date: '🌙', trip: '🧳' };

export const exceptionId = (eventId: string, occDay: LocalDay): string => `${eventId}.${occDay}`;

/** Splits an `occ` id by position, so it is safe whatever characters event ids contain. */
export function parseOccId(id: string): { eventId: string; occDay: LocalDay } | null {
  const occDay = id.slice(-10);
  if (id.length < 12 || id[id.length - 11] !== '.' || !/^\d{4}-\d{2}-\d{2}$/.test(occDay)) return null;
  return { eventId: id.slice(0, -11), occDay };
}

/** A member's stable seat: their index among the Raft's member ids sorted ascending. */
export function seatOf(member: MemberId, members: readonly MemberId[]): 0 | 1 {
  return [...members].sort().indexOf(member) === 1 ? 1 : 0;
}

export const slotId = (dateId: string, occ: LocalDay, seat: 0 | 1): string => `s.${dateId}.${occ}.${seat}`;

/** A surprise the planner has not opened up yet. */
export const isWrapped = (o: { surprise?: SurpriseMark | null }): boolean => !!o.surprise && o.surprise.revealedAt == null;

// ── refs (spec 4.12) ───────────────────────────────────────────────────────────────────────────────────────

export const WRAPPED_TITLE = "Something's planned";

export function eventRef(id: string, title: string, emoji?: string | null): UsRef {
  return { module: FEATURE, kind: 'event', id, title: title || WRAPPED_TITLE, ...(emoji ? { emoji } : {}) };
}
export function occRef(o: Pick<Occ, 'eventId' | 'refDay' | 'title' | 'emoji' | 'kind' | 'surprise'>): UsRef {
  const emoji = isWrapped(o) ? '🎁' : o.emoji || KIND_EMOJI[o.kind] || '🗓️';
  if (o.refDay === null) return eventRef(o.eventId, o.title, emoji);
  return { module: FEATURE, kind: 'occ', id: exceptionId(o.eventId, o.refDay), title: o.title || WRAPPED_TITLE, emoji };
}
export const dateRef = (d: { id: string; title: string; emoji?: string }): UsRef =>
  ({ module: FEATURE, kind: 'date', id: d.id, title: d.title, ...(d.emoji ? { emoji: d.emoji } : {}) });
export const ideaRef = (id: string, title: string, emoji?: string | null): UsRef =>
  ({ module: FEATURE, kind: 'idea', id, title, ...(emoji ? { emoji } : {}) });
export const slotRef = (id: string, title: string): UsRef => ({ module: FEATURE, kind: 'note', id, title, emoji: '💌' });

// ── routes ─────────────────────────────────────────────────────────────────────────────────────────────────

const enc = encodeURIComponent;
const query = (q: Record<string, string | undefined>): string => {
  const parts = Object.entries(q).filter(([, v]) => v).map(([k, v]) => `${k}=${enc(v as string)}`);
  return parts.length ? `?${parts.join('&')}` : '';
};
export type Scope = 'one' | 'all';
export const routes = {
  home: '/',
  day: (day: LocalDay) => `/day/${day}`,
  /** the occurrence an 'event' ref means: the plan itself, or the first day of one that repeats by now */
  firstOf: (eventId: string) => `/e/${enc(eventId)}?first=1`,
  create: (q: { day?: string; someday?: string; dup?: string; surprise?: string } = {}) => `/new${query(q)}`,
  event: (eventId: string, occDay?: LocalDay | null) => `/e/${enc(eventId)}${occDay ? `/${occDay}` : ''}`,
  edit: (eventId: string, occDay?: LocalDay | null, scope?: Scope) => `/e/${enc(eventId)}${occDay ? `/${occDay}` : ''}/edit${query({ scope })}`,
  someday: '/someday',
  shelf: '/countdowns',
  newDate: '/countdowns/new',
  date: (id: string) => `/countdowns/${enc(id)}`,
  editDate: (id: string) => `/countdowns/${enc(id)}/edit`,
  settings: '/settings',
};
export const occRoute = (o: Pick<Occ, 'eventId' | 'occDay'>): string => routes.event(o.eventId, o.occDay);

/** Where a ref of this module opens: its path, or null when the kind or id means nothing here. */
export function refRoute(kind: string, id: string): string | null {
  if (kind === 'event') return routes.firstOf(id);
  if (kind === 'occ') {
    const o = parseOccId(id);
    return o && routes.event(o.eventId, o.occDay);
  }
  if (kind === 'date') return routes.date(id);
  if (kind === 'idea') return routes.someday;
  // A note's id is 's.<dateId>.<occDay>.<seat>'.
  if (kind === 'note' && /^s\..+\.\d{4}-\d{2}-\d{2}\.[01]$/.test(id)) return routes.date(id.slice(2, -13));
  return null;
}
