// The goal editor's rules: the draft a form edits, validation, the mapping to and from a kit care item, and the
// one-line schedule summaries shown on goal detail and idea cards.
import type { CareItem, CareKind, Schedule, ShareLevel } from '@/kits/pet-cove-kit';
import { isAreaId } from '../content/areas';
import type { AreaId } from '../content/areas';
import { launchById } from '../content/launches';
import { WEEKDAY_SHORT, WEEK_ORDER, formatShort, isLocalDay } from './dates';
import type { LocalDay } from './dates';
import { launchTargetOf } from './launch';
import { isShareLevel, modeForShare, shareOfItem } from './share';

export type ScheduleKind = Schedule['kind'];
export type Part = 'morning' | 'afternoon' | 'evening' | 'any';

export const SCHEDULE_KINDS: readonly ScheduleKind[] = ['daily', 'weekdays', 'times-per-week', 'every-n-days', 'once', 'anytime'];
export const PARTS: readonly Part[] = ['morning', 'afternoon', 'evening', 'any'];
export const PART_LABELS: Record<Part, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', any: 'Any time' };
export const KIND_LABELS: Record<ScheduleKind, string> = {
  daily: 'Every day',
  weekdays: 'Some days',
  'times-per-week': 'A few times a week',
  'every-n-days': 'Every few days',
  once: 'Just once',
  anytime: 'Whenever',
};

export const GOAL_LIMITS = {
  title: 60,
  tiny: 60,
  cue: 60,
  activeGoals: 30,
  times: { min: 1, max: 6 },
  everyN: { min: 2, max: 30 },
  rest: { min: 2, max: 30 },
} as const;

/** Sentinel for `GoalDraft.launchId`: keep a launch link Forage's catalog does not know (set by another module). */
export const KEEP_LAUNCH = '__keep__';

export const ANCHOR_PREFIX = 'After I ';

/** What the editor form holds. Every field is always present so the form stays controlled. */
export interface GoalDraft {
  title: string;
  icon: string;
  tiny: string;
  /** the anchor without its fixed "After I " opening */
  cue: string;
  kind: ScheduleKind;
  /** 0 = Sunday … 6 = Saturday */
  weekdays: number[];
  times: number;
  n: number;
  /** '' = no date */
  date: LocalDay | '';
  part: Part;
  areaId: AreaId | null;
  /** a launch catalog id, KEEP_LAUNCH, or null for "just a tick" */
  launchId: string | null;
  share: ShareLevel;
}

export function isScheduleKind(value: unknown): value is ScheduleKind {
  return typeof value === 'string' && (SCHEDULE_KINDS as readonly string[]).includes(value);
}

export function isPart(value: unknown): value is Part {
  return typeof value === 'string' && (PARTS as readonly string[]).includes(value);
}

export function defaultSchedule(): Schedule {
  return { kind: 'daily', part: 'any' };
}

export function defaultDraft(share: ShareLevel = 'me'): GoalDraft {
  return {
    title: '', icon: '', tiny: '', cue: '',
    kind: 'daily', weekdays: [1, 2, 3, 4, 5], times: 3, n: 2, date: '', part: 'any',
    areaId: null, launchId: null, share,
  };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function cleanWeekdays(days: readonly unknown[] | undefined): number[] {
  const set = new Set<number>();
  for (const d of days ?? []) if (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6) set.add(d);
  return WEEK_ORDER.filter((d) => set.has(d));
}

/** Count user-visible characters (an emoji with modifiers is one). */
export function graphemeCount(text: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    let n = 0;
    for (const _ of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) n++;
    return n;
  }
  return Array.from(text).length;
}

/** True for exactly one emoji (one grapheme that is not plain text). */
export function isSingleEmoji(text: string): boolean {
  if (!text || /^[\p{L}\p{N}\p{P}\p{Z}\p{C}]/u.test(text)) return false;
  return graphemeCount(text) === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text);
}

/** Collapse runs of whitespace and trim: how titles, tiny versions and cues are stored. */
export function tidy(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** "One note" → "One note."; words that already end in a mark are left alone. */
export function asSentence(text: string): string {
  const clean = tidy(text);
  return /[.!?…]['"’”)]*$/.test(clean) ? clean : `${clean}.`;
}

/** Case- and space-insensitive title comparison (ideas "already in your Forage"). */
export function sameTitle(a: string, b: string): boolean {
  return tidy(a).toLocaleLowerCase() === tidy(b).toLocaleLowerCase();
}

// ---- anchor -------------------------------------------------------------------------------------------------

/** "put the kettle on" → "After I put the kettle on"; '' → undefined. */
export function anchorFromCue(cue: string): string | undefined {
  const clean = tidy(cue).replace(/[.,;:!]+$/, '');
  return clean ? `${ANCHOR_PREFIX}${clean}` : undefined;
}

/** The editable part of a stored anchor. Anchors written elsewhere without the fixed opening are kept whole. */
export function cueFromAnchor(anchor: string | null | undefined): string {
  const clean = tidy(anchor ?? '');
  if (clean.toLowerCase().startsWith(ANCHOR_PREFIX.toLowerCase())) return clean.slice(ANCHOR_PREFIX.length);
  return clean;
}

function lowerFirst(text: string): string {
  if (text.length < 2) return text.toLowerCase();
  const second = text[1];
  if (text[0] === 'I' && (second === ' ' || second === "'" || second === '’')) return text;
  return second === second.toLowerCase() ? text[0].toLowerCase() + text.slice(1) : text;
}

/** "After I put the kettle on, I will stretch my back." — undefined when the goal has no anchor. */
export function anchorSentence(anchor: string | null | undefined, title: string): string | undefined {
  const cue = cueFromAnchor(anchor);
  if (!cue) return undefined;
  const what = lowerFirst(tidy(title)).replace(/[.!]+$/, '');
  return what ? `${ANCHOR_PREFIX}${cue}, I will ${what}.` : `${ANCHOR_PREFIX}${cue}…`;
}

// ---- validation ---------------------------------------------------------------------------------------------

export type GoalField = 'title' | 'icon' | 'tiny' | 'cue' | 'weekdays' | 'date';
export interface GoalValidation {
  ok: boolean;
  errors: Partial<Record<GoalField, string>>;
}

/**
 * Check a draft. `keepDate` is the date an existing goal already had: an old "just once" date may be saved
 * again unchanged even though it is no longer "today or later".
 */
export function validateGoal(draft: GoalDraft, today: LocalDay, keepDate?: LocalDay | null): GoalValidation {
  const errors: GoalValidation['errors'] = {};
  const title = tidy(draft.title);
  if (!title) errors.title = 'Give it a name.';
  else if (title.length > GOAL_LIMITS.title) errors.title = `Keep it to ${GOAL_LIMITS.title} characters.`;
  if (draft.icon && !isSingleEmoji(draft.icon)) errors.icon = 'Pick one emoji.';
  if (tidy(draft.tiny).length > GOAL_LIMITS.tiny) errors.tiny = `Keep it to ${GOAL_LIMITS.tiny} characters.`;
  if (tidy(draft.cue).length > GOAL_LIMITS.cue) errors.cue = `Keep it to ${GOAL_LIMITS.cue} characters.`;
  if (draft.kind === 'weekdays' && cleanWeekdays(draft.weekdays).length === 0) errors.weekdays = 'Pick at least one day.';
  if (draft.kind === 'once' && draft.date) {
    if (!isLocalDay(draft.date)) errors.date = 'Pick today or later.';
    else if (draft.date < today && draft.date !== keepDate) errors.date = 'Pick today or later.';
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

// ---- draft ↔ schedule ↔ item --------------------------------------------------------------------------------

/** The stored schedule for a draft: only the fields its kind uses, with numbers clamped to their limits. */
export function scheduleFromDraft(draft: GoalDraft, perDay?: number): Schedule {
  const part: Part = draft.kind === 'anytime' ? 'any' : draft.part;
  const base: Schedule = { kind: draft.kind, part };
  if (draft.kind === 'weekdays') base.weekdays = cleanWeekdays(draft.weekdays);
  if (draft.kind === 'times-per-week') base.times = clampInt(draft.times, GOAL_LIMITS.times.min, GOAL_LIMITS.times.max, 3);
  if (draft.kind === 'every-n-days') base.n = clampInt(draft.n, GOAL_LIMITS.everyN.min, GOAL_LIMITS.everyN.max, 2);
  if (draft.kind === 'once' && draft.date && isLocalDay(draft.date)) base.date = draft.date;
  if (perDay && perDay > 1 && draft.kind !== 'once' && draft.kind !== 'anytime') base.perDay = perDay;
  return base;
}

/** Load a stored item into the form. */
export function draftFromItem(item: CareItem): GoalDraft {
  const s = item.schedule;
  const base = defaultDraft(shareOfItem(item));
  const target = launchTargetOf(item.launch);
  return {
    ...base,
    title: item.title,
    icon: item.icon ?? '',
    tiny: item.tiny ?? '',
    cue: cueFromAnchor(item.anchor),
    kind: isScheduleKind(s.kind) ? s.kind : 'daily',
    weekdays: s.kind === 'weekdays' ? cleanWeekdays(s.weekdays) : base.weekdays,
    times: clampInt(s.times, GOAL_LIMITS.times.min, GOAL_LIMITS.times.max, base.times),
    n: clampInt(s.n, GOAL_LIMITS.everyN.min, GOAL_LIMITS.everyN.max, base.n),
    date: s.kind === 'once' && s.date && isLocalDay(s.date) ? s.date : '',
    part: isPart(s.part) ? s.part : 'any',
    areaId: isAreaId(item.areaId) ? item.areaId : null,
    launchId: target ? target.id : item.launch ? KEEP_LAUNCH : null,
  };
}

export type CareItemInput = Omit<CareItem, 'id' | 'createdAt'> & { id?: string };

/**
 * The `saveCareItem` argument for a draft (spec 5.1). `toLink` is the platform's `link()`; it is passed in so
 * this stays a pure function. Fields the editor does not own (pause, archive, per-partner sizes) pass through
 * from `existing` unchanged.
 */
export function itemInputFromDraft(
  draft: GoalDraft,
  ctx: { ownerId: string; existing?: CareItem; toLink: (module: string, path: string) => string; defaultIcon: string },
): CareItemInput {
  const { existing } = ctx;
  const target = draft.launchId && draft.launchId !== KEEP_LAUNCH ? launchById(draft.launchId) : undefined;
  const kept = draft.launchId === KEEP_LAUNCH && existing?.launch ? existing : undefined;
  const kind: CareKind = target ? target.kind : kept ? kept.kind : 'goal';
  const launch = target ? ctx.toLink(target.module, target.path) : kept?.launch;
  const tiny = tidy(draft.tiny);
  const passThrough: Partial<CareItem> = existing ? { ...existing } : {};
  delete passThrough.createdAt;
  return {
    ...passThrough,
    owner: ctx.ownerId,
    mode: modeForShare(draft.share),
    module: 'pet-goals',
    title: tidy(draft.title),
    icon: isSingleEmoji(draft.icon) ? draft.icon : ctx.defaultIcon,
    tiny: tiny || undefined,
    anchor: anchorFromCue(draft.cue),
    kind,
    schedule: scheduleFromDraft(draft, existing?.schedule.perDay),
    areaId: draft.areaId ?? undefined,
    launch,
    share: draft.share,
    pausedUntil: existing?.pausedUntil,
    archivedAt: existing?.archivedAt,
  };
}

/**
 * Apply a prefill query (`/new?title=&icon=&tiny=&anchor=&area=&part=&launch=&kind=`) to a draft. Unknown or
 * malformed values are ignored; over-long text is cut to its limit. `kind` is the cadence ('daily', 'anytime', …);
 * `launch` is a launch catalog id or a deep link the catalog knows.
 */
export function applyPrefill(base: GoalDraft, query: Record<string, string>): GoalDraft {
  const next: GoalDraft = { ...base };
  const cut = (text: string, limit: number): string => Array.from(tidy(text)).slice(0, limit).join('');
  if (query.title) next.title = cut(query.title, GOAL_LIMITS.title);
  if (query.icon && isSingleEmoji(query.icon)) next.icon = query.icon;
  if (query.tiny) next.tiny = cut(query.tiny, GOAL_LIMITS.tiny);
  if (query.anchor) next.cue = cut(cueFromAnchor(query.anchor), GOAL_LIMITS.cue);
  if (isAreaId(query.area)) next.areaId = query.area;
  if (isPart(query.part)) next.part = query.part;
  if (isScheduleKind(query.kind)) next.kind = query.kind;
  if (query.launch) {
    const target = launchById(query.launch) ?? launchTargetOf(query.launch);
    if (target) next.launchId = target.id;
  }
  if (isShareLevel(query.share)) next.share = query.share;
  return next;
}

/** True when two drafts would save the same goal (for the "leave without saving?" question). */
export function sameDraft(a: GoalDraft, b: GoalDraft): boolean {
  return (
    tidy(a.title) === tidy(b.title) && a.icon === b.icon && tidy(a.tiny) === tidy(b.tiny) && tidy(a.cue) === tidy(b.cue) &&
    a.areaId === b.areaId && a.launchId === b.launchId && a.share === b.share &&
    JSON.stringify(scheduleFromDraft(a)) === JSON.stringify(scheduleFromDraft(b))
  );
}

// ---- summaries ----------------------------------------------------------------------------------------------

function weekdayList(days: readonly number[] | undefined): string {
  const clean = cleanWeekdays(days);
  if (clean.length === 7) return 'Every day';
  if (clean.length === 5 && [1, 2, 3, 4, 5].every((d) => clean.includes(d))) return 'Mon to Fri';
  if (clean.length === 2 && clean.includes(6) && clean.includes(0)) return 'Sat, Sun';
  if (clean.length === 0) return 'Some days';
  return clean.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

function cadence(s: Schedule, today?: LocalDay): string {
  switch (s.kind) {
    case 'daily':
      return 'Every day';
    case 'weekdays':
      return weekdayList(s.weekdays);
    case 'times-per-week': {
      const times = clampInt(s.times, 1, 7, 1);
      return times === 1 ? 'Once a week' : `${times} times a week`;
    }
    case 'every-n-days': {
      const n = clampInt(s.n, 2, 30, 2);
      return n === 2 ? 'Every other day' : `Every ${n} days`;
    }
    case 'once':
      return s.date && isLocalDay(s.date) ? `Once, on ${formatShort(s.date, today)}` : 'Once';
    case 'anytime':
      return 'Whenever';
    default:
      return 'Whenever';
  }
}

/** "Every day · morning", "Mon, Wed, Fri", "3 times a week · evening · 3 a day", "Once, on 14 Jan", "Whenever". With `today`, a date in another year says so. */
export function scheduleSummary(s: Schedule, today?: LocalDay): string {
  const parts = [cadence(s, today)];
  if (s.kind !== 'anytime' && s.part && s.part !== 'any') parts.push(s.part);
  if (s.perDay && s.perDay > 1) parts.push(`${s.perDay} a day`);
  return parts.join(' · ');
}

/** The small lower-case tag on idea cards: "every day", "3 a week", "every 2 days". */
export function scheduleTag(s: Schedule): string {
  switch (s.kind) {
    case 'times-per-week': {
      const times = clampInt(s.times, 1, 7, 1);
      return times === 1 ? 'once a week' : `${times} a week`;
    }
    case 'every-n-days':
      return `every ${clampInt(s.n, 2, 30, 2)} days`;
    case 'weekdays': {
      const text = weekdayList(s.weekdays);
      return text === 'Every day' || text === 'Some days' ? text.toLowerCase() : text;
    }
    default:
      return cadence(s).toLowerCase();
  }
}
