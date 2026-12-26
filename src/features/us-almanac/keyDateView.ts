// Rules of the key-date list and its editor (spec 4.7). The dates themselves live in the kit. Pure.
import { nextOccurrence, type KeyDate, type KeyDateInput, type KeyDateKind, type LocalDay, type MemberId, type Occurrence, type UsRef, type Who } from '@/kits/us-common-kit';
import { isRealDay } from './days';
import { figure, plural, weekdayDate } from './words';

export const TITLE_MAX = 60;
export const ACTIVE_MAX = 100;
export const STRIP_SIZE = 4;

export const dateRef = (d: Pick<KeyDate, 'id' | 'title' | 'emoji'>): UsRef => ({ module: 'us-almanac', kind: 'date', id: d.id, title: d.title, ...(d.emoji ? { emoji: d.emoji } : {}) });

// ── Kinds ────────────────────────────────────────────────────────────────────────────────────────────────

export const KIND_LABELS: Record<KeyDateKind, string> = {
  anniversary: 'Anniversary',
  birthday: 'Birthday',
  countdown: 'Countdown',
  visit: 'Visit',
  custom: 'Something else',
};
const KINDS: KeyDateKind[] = ['anniversary', 'birthday', 'countdown', 'visit', 'custom'];

export const asKind = (value: unknown): KeyDateKind | null => KINDS.find((k) => k === value) ?? null;

/** Visits lead while the two are apart. */
export const kindOrder = (apart: boolean): KeyDateKind[] => (apart ? ['visit', ...KINDS.filter((k) => k !== 'visit')] : KINDS);

export interface People {
  me: MemberId;
  partner: MemberId | null;
  partnerName: string | null;
}
export interface KindDefaults {
  yearly: boolean;
  who: Who;
  emoji: string;
  placeholder: string;
}

export function kindDefaults(kind: KeyDateKind, people: People): KindDefaults {
  switch (kind) {
    case 'anniversary':
      return { yearly: true, who: 'both', emoji: '💞', placeholder: "First trip, moving day, the first 'I love you'" };
    case 'birthday':
      return { yearly: true, who: people.partner ?? people.me, emoji: '🎂', placeholder: people.partnerName ? `${people.partnerName}'s birthday` : 'Your birthday' };
    case 'countdown':
      return { yearly: false, who: 'both', emoji: '⏳', placeholder: 'The trip, the move, the concert' };
    case 'visit':
      return { yearly: false, who: 'both', emoji: '🧳', placeholder: 'Seeing each other' };
    case 'custom':
      return { yearly: false, who: 'both', emoji: '⭐', placeholder: 'Anything worth counting' };
  }
}

// ── The editor's draft ───────────────────────────────────────────────────────────────────────────────────

interface DateFields {
  kind: KeyDateKind;
  title: string;
  day: string;
  yearly: boolean;
  noYear: boolean;
  who: Who;
  emoji: string;
}
export interface DateDraft extends DateFields {
  id?: string;
}

/**
 * The fields set by hand in this editor, and nothing else. Everything the person did not touch is read from the date as
 * it is now, so two people can change different things about one date at the same time.
 */
export type DateEdits = Partial<DateFields>;

/** What the editor shows: a new date with the defaults of its kind, or a stored one, with my edits on top. */
export function draftOf(date: KeyDate | null, edits: DateEdits, people: People, startKind: KeyDateKind): DateDraft {
  if (!date) {
    const kind = edits.kind ?? startKind;
    const { yearly, who, emoji } = kindDefaults(kind, people);
    return { kind, title: '', day: '', yearly, noYear: false, who, emoji, ...edits };
  }
  return {
    id: date.id, kind: date.kind, title: date.title, day: date.day, yearly: date.yearly, noYear: date.noYear === true, who: date.who,
    emoji: date.emoji ?? kindDefaults(date.kind, people).emoji,
    ...edits,
  };
}

export const canHideYear = (d: Pick<DateDraft, 'kind' | 'yearly'>): boolean => d.yearly && (d.kind === 'birthday' || d.kind === 'anniversary');

/** Countdowns and visits look forward, when they are made. */
export const looksForward = (d: Pick<DateDraft, 'id' | 'kind'>): boolean => !d.id && (d.kind === 'countdown' || d.kind === 'visit');

export function dayProblem(d: DateDraft, today: LocalDay): 'empty' | 'unreal' | 'past' | null {
  if (!d.day) return 'empty';
  if (!isRealDay(d.day)) return 'unreal';
  return looksForward(d) && d.day < today ? 'past' : null;
}

export const canSave = (d: DateDraft, today: LocalDay): boolean => d.title.trim().length > 0 && dayProblem(d, today) === null;

/**
 * What to hand to the kit, or null when a stored date would stay as it is. The kit wants every plain field; the ones I did
 * not touch carry what is stored at this moment. The optional ones are left out unless something I did decides them.
 */
export function inputOf(d: DateDraft, date: KeyDate | null, edits: DateEdits): KeyDateInput | null {
  const title = d.title.trim().slice(0, TITLE_MAX);
  const noYear = canHideYear(d) && d.noYear;
  const plain = { kind: d.kind, title, day: d.day, yearly: d.yearly, who: d.who };
  if (!date) return { ...plain, emoji: d.emoji, noYear };
  const input: KeyDateInput = {
    id: date.id, ...plain,
    ...(edits.emoji !== undefined && edits.emoji !== date.emoji ? { emoji: d.emoji } : {}),
    ...(noYear !== (date.noYear === true) ? { noYear } : {}),
  };
  const same = 'emoji' in input || 'noYear' in input
    ? false
    : title === date.title && d.kind === date.kind && d.day === date.day && d.yearly === date.yearly && d.who === date.who;
  return same ? null : input;
}

/** A date of the same kind already on that month and day. */
export function twinOf(draft: Pick<DateDraft, 'id' | 'kind' | 'day'>, dates: readonly KeyDate[]): KeyDate | null {
  if (!isRealDay(draft.day)) return null;
  return dates.find((d) => !d.fixed && d.deletedAt == null && d.id !== draft.id && d.kind === draft.kind && d.day.slice(5) === draft.day.slice(5)) ?? null;
}

/** Stored dates that are not removed. The together-since row is not one of them. */
export const activeCount = (dates: readonly KeyDate[]): number => dates.filter((d) => !d.fixed && d.deletedAt == null).length;

// ── Rows ─────────────────────────────────────────────────────────────────────────────────────────────────

export function countdownLabel(inDays: number): string {
  if (inDays === 0) return 'Today';
  if (inDays === 1) return 'Tomorrow';
  if (inDays === -1) return 'Yesterday';
  return inDays > 0 ? `${figure(inDays)} days` : `${figure(-inDays)} days ago`;
}

export function dateSubline(d: Pick<KeyDate, 'kind' | 'yearly' | 'noYear'>, occ: Occurrence, today: LocalDay): string {
  if (d.yearly && !d.noYear && occ.turning !== undefined && occ.turning >= 1) {
    if (d.kind === 'anniversary') return `${occ.turning} ${plural(occ.turning, 'year')}`;
    if (d.kind === 'birthday') return `turning ${occ.turning}`;
  }
  return weekdayDate(occ.day, today);
}

export interface DateRow {
  date: KeyDate;
  occ: Occurrence;
}
export interface DateGroups {
  soon: DateRow[];
  later: DateRow[];
  behind: DateRow[];
  removed: DateRow[];
}

const REMOVED_DAYS = 30;

/** `dates` in the kit's order (nearest first, then past dates, most recent first). */
export function groupDates(dates: readonly KeyDate[], today: LocalDay, at: number): DateGroups {
  const groups: DateGroups = { soon: [], later: [], behind: [], removed: [] };
  for (const date of dates) {
    const row = { date, occ: nextOccurrence(date, today) };
    if (date.deletedAt != null) {
      if (at - date.deletedAt < REMOVED_DAYS * 86_400_000) groups.removed.push(row);
    } else if (row.occ.inDays < 0) groups.behind.push(row);
    else (row.occ.inDays <= 30 ? groups.soon : groups.later).push(row);
  }
  groups.removed.sort((a, b) => (b.date.deletedAt ?? 0) - (a.date.deletedAt ?? 0));
  return groups;
}

export function stripDates(dates: readonly KeyDate[], today: LocalDay): DateRow[] {
  return dates
    .filter((d) => d.deletedAt == null)
    .map((date) => ({ date, occ: nextOccurrence(date, today) }))
    .filter((row) => row.occ.inDays >= 0)
    .slice(0, STRIP_SIZE);
}

export function nextVisit(dates: readonly KeyDate[], today: LocalDay): DateRow | null {
  return stripDates(dates.filter((d) => d.kind === 'visit'), today)[0] ?? null;
}
