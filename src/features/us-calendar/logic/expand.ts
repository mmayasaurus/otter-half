// Repeating events are never materialised: occurrences are worked out on read (spec 4.2, 4.4).
import {
  addDays, clampMonthDay, diffDays, firstOccurrence, normalizeRepeat, occurrencesBetween,
} from '@/kits/us-plan-kit';
import {
  EXPAND_CAP, exceptionId, type CalEvent, type CalException, type EventFields, type LocalDay, type Occ, type OccPatch, type OccState,
  type Row, type Rule,
} from '../model';
import { shownUntil } from './time';

/** Does the rule itself produce this day? */
export function isOccurrence(rule: Rule, day: LocalDay): boolean {
  return occurrencesBetween(rule, day, day, 1).length === 1;
}

const stateOf = (s: OccState): OccState => ({
  outcome: s.outcome ?? null, happenedAt: s.happenedAt ?? null, keptAt: s.keptAt ?? null,
  memorySentAt: s.memorySentAt ?? null, packingSentAt: s.packingSentAt ?? null, dismissed: s.dismissed ?? null,
});

const PATCHABLE = [
  'title', 'emoji', 'kind', 'who', 'allDay', 'day', 'endDay', 'start', 'end', 'tz', 'place', 'notes', 'remind', 'remindWho',
] as const satisfies readonly (keyof EventFields)[];
export const PATCH_KEYS: readonly (keyof EventFields)[] = PATCHABLE;

/** The keys of a patch that really override something ('' and [] count: "explicitly empty for this day"). */
export function patchKeys(patch: OccPatch | null | undefined): (keyof EventFields)[] {
  return patch ? PATCH_KEYS.filter((k) => patch[k] !== undefined && patch[k] !== null) : [];
}

/** One occurrence with its own changes laid over the event's fields. */
export function buildOcc(ev: Row<CalEvent>, occDay: LocalDay | null, exc?: Row<CalException>): Occ {
  const e = ev.data;
  const live = exc && exc.data.deletedAt == null ? exc : undefined;
  const patch = live?.data.patch ?? null;
  const keys = patchKeys(patch);
  const f: EventFields = { ...e };
  for (const k of keys) (f as unknown as Record<string, unknown>)[k] = patch![k];
  const span = Math.max(0, diffDays(e.endDay ?? e.day, e.day));
  const day = patch?.day ?? occDay ?? e.day;
  const endDay = patch?.endDay ?? addDays(day, span);
  const timed = !f.allDay && !!f.start;
  const first = e.firstRef ?? null;
  const own = occDay === null || (first !== null && occDay === e.day);
  const text = (v: string | null | undefined): string | undefined => (v ? v : undefined);
  return {
    key: occDay === null ? ev.id : exceptionId(ev.id, occDay),
    eventId: ev.id,
    occDay,
    own,
    refDay: !own ? occDay : first === 'event' ? null : first,
    changed: keys.length > 0,
    title: f.title,
    emoji: text(f.emoji),
    kind: f.kind,
    who: f.who,
    allDay: !timed,
    day,
    endDay: endDay < day ? day : endDay,
    start: timed ? f.start! : undefined,
    end: timed ? text(f.end) : undefined,
    tz: timed ? text(f.tz) : undefined,
    place: text(f.place),
    notes: text(f.notes),
    remind: [...(f.remind ?? [])].sort((a, b) => a - b),
    remindWho: f.remindWho || f.who,
    repeat: e.repeat ?? undefined,
    from: e.from ?? undefined,
    fromSomeday: text(e.fromSomeday),
    surprise: e.surprise ?? undefined,
    state: stateOf(own ? e : (live?.data ?? {})),
    pending: ev.pending === true || live?.pending === true,
  };
}

/** Day; all-day and multi-day before timed; start clock; title; key. */
export function compareOcc(a: Occ, b: Occ): number {
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  const wide = (o: Occ): number => (o.allDay || shownUntil(o) !== o.day ? 0 : 1);
  if (wide(a) !== wide(b)) return wide(a) - wide(b);
  const sa = a.start ?? '';
  const sb = b.start ?? '';
  if (sa !== sb) return sa < sb ? -1 : 1;
  return a.title.localeCompare(b.title) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
}

const touches = (o: Pick<Occ, 'day' | 'endDay'>, from: LocalDay, to: LocalDay): boolean => o.day <= to && o.endDay >= from;

function byEvent(exceptions: readonly Row<CalException>[]): Map<string, Row<CalException>[]> {
  const map = new Map<string, Row<CalException>[]>();
  for (const x of exceptions) {
    if (x.data.deletedAt != null) continue;
    const list = map.get(x.data.eventId);
    if (list) list.push(x);
    else map.set(x.data.eventId, [x]);
  }
  return map;
}

/** Every occurrence that touches [from, to], sorted. */
export function expand(
  events: readonly Row<CalEvent>[], exceptions: readonly Row<CalException>[], from: LocalDay, to: LocalDay, cap = EXPAND_CAP,
): Occ[] {
  const own = byEvent(exceptions);
  const out: Occ[] = [];
  for (const ev of events) {
    const e = ev.data;
    if (e.deletedAt != null) continue;
    if (!e.repeat) {
      const o = buildOcc(ev, null);
      if (touches(o, from, to)) out.push(o);
      continue;
    }
    const mine = new Map((own.get(ev.id) ?? []).map((x) => [x.data.occDay, x]));
    const span = Math.max(0, diffDays(e.endDay ?? e.day, e.day));
    const days = new Set(occurrencesBetween(e.repeat, addDays(from, -span), to, cap));
    // Moved or stretched occurrences can reach into the range from outside it.
    for (const [occDay, x] of mine) {
      if ((x.data.patch?.day || x.data.patch?.endDay) && !days.has(occDay) && isOccurrence(e.repeat, occDay)) days.add(occDay);
    }
    for (const occDay of days) {
      const x = mine.get(occDay);
      if (x?.data.cancelled) continue;
      const o = buildOcc(ev, occDay, x);
      if (touches(o, from, to)) out.push(o);
    }
  }
  return out.sort(compareOcc);
}

/** The occurrence a detail screen shows, or null when the day is not (or no longer) one of the event's. */
export function findOcc(ev: Row<CalEvent>, occDay: LocalDay | null, exc?: Row<CalException>): Occ | null {
  if (!ev.data.repeat) return occDay === null ? buildOcc(ev, null) : null;
  if (occDay === null || !isOccurrence(ev.data.repeat, occDay)) return null;
  if (exc && exc.data.deletedAt == null && exc.data.cancelled) return null;
  return buildOcc(ev, occDay, exc);
}

/** The day a series opens on without one: its next occurrence from `today`, otherwise its last one before it. */
export function nextOccDay(ev: Row<CalEvent>, exceptions: readonly Row<CalException>[], today: LocalDay): LocalDay | null {
  const rule = ev.data.repeat;
  if (!rule) return null;
  const gone = new Set(exceptions.filter((x) => x.data.eventId === ev.id && x.data.deletedAt == null && x.data.cancelled).map((x) => x.data.occDay));
  const span = Math.max(0, diffDays(ev.data.endDay ?? ev.data.day, ev.data.day));
  const from = addDays(today, -span) < rule.anchor ? rule.anchor : addDays(today, -span);
  const ahead = occurrencesBetween(rule, from, addDays(from, 366 * 8), gone.size + 1).find((d) => !gone.has(d));
  if (ahead) return ahead;
  const past = occurrencesBetween(rule, rule.anchor, today, 5000).filter((d) => !gone.has(d));
  return past[past.length - 1] ?? null;
}

// ── writing rules ──────────────────────────────────────────────────────────────────────────────────────────

const isLastOfMonth = (d: LocalDay): boolean => addDays(d, 1).slice(5, 7) !== d.slice(5, 7);

/**
 * Keeps the invariant of a series: its day is the rule's anchor and is itself an occurrence. Null when the rule ends
 * before its first one.
 */
export function normalizeSeries(
  day: LocalDay, endDay: LocalDay | null | undefined, rule: Rule,
): { day: LocalDay; endDay: LocalDay | null; repeat: Rule } | null {
  const anchored = normalizeRepeat({ ...rule, anchor: day }) as Rule;
  const first = firstOccurrence(anchored, day);
  if (!first) return null;
  const span = Math.max(0, diffDays(endDay ?? day, day));
  return { day: first, endDay: span > 0 ? addDays(first, span) : null, repeat: { ...anchored, anchor: first } };
}

/** The same rhythm, moved by `delta` days so that it falls on `newDay`. */
export function shiftRule(rule: Rule, delta: number, newDay: LocalDay): Rule {
  const next: Rule = { ...rule, anchor: addDays(rule.anchor, delta) };
  if (rule.weekdays) {
    next.weekdays = [...new Set(rule.weekdays.map((w) => (((w + delta) % 7) + 7) % 7))].sort((a, b) => a - b);
  }
  if (rule.monthDay !== undefined) {
    next.monthDay = rule.monthDay === 'last' && isLastOfMonth(newDay) ? 'last' : Number(newDay.slice(8));
  }
  return next;
}

/** Do two rules make the same pattern? The end date and the anchor do not count. */
export function samePattern(a: Rule | null | undefined, b: Rule | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  const shape = (r: Rule): string => {
    const n = normalizeRepeat(r) as Rule;
    return JSON.stringify([n.every, n.unit, n.weekdays ?? null, n.monthDay ?? null]);
  };
  return shape(a) === shape(b);
}

/** The same series without its days before `from`. */
function startingFrom(from: LocalDay, s: { day: LocalDay; endDay: LocalDay | null; repeat: Rule } | null): SeriesShape | null {
  if (!s || s.day >= from) return s;
  const day = firstOccurrence(s.repeat, from);
  return day ? { day, endDay: s.endDay && addDays(day, diffDays(s.endDay, s.day)), repeat: { ...s.repeat, anchor: day } } : null;
}

export interface SeriesShape { day: LocalDay; endDay: LocalDay | null; repeat: Rule | null }
export type PatternChange =
  /** the event itself takes the new shape; `resets` are the one-day changes that no longer fit */
  | ({ mode: 'place'; resets: string[] } & SeriesShape)
  /** what has already happened stays: the old event ends on `until`, a new one carries on */
  | ({ mode: 'split'; until: LocalDay; resets: string[] } & SeriesShape)
  /** the series is over, so there is nothing left to move */
  | { mode: 'finished' }
  /** the new rhythm would end before its first one */
  | { mode: 'empty' };

/**
 * "Every one": what happens to the pattern when the form, opened on `occDay`, is saved. `change.day` is that
 * occurrence's day as edited; the series moves by the same number of days.
 */
export function planPatternChange(
  event: Row<Pick<CalEvent, 'day' | 'endDay' | 'repeat' | 'firstRef' | 'happenedAt' | 'keptAt'>>, exceptions: readonly Row<CalException>[],
  change: { occDay: LocalDay; day: LocalDay; endDay: LocalDay | null; repeat: Rule | null }, today: LocalDay,
): PatternChange {
  const e = event.data;
  const rule = e.repeat!;
  const delta = diffDays(change.day, change.occDay);
  const span = Math.max(0, diffDays(change.endDay ?? change.day, change.day));
  const end = (d: LocalDay): LocalDay | null => (span > 0 ? addDays(d, span) : null);
  const moved = delta === 0 ? rule : shiftRule(rule, delta, change.day);
  const same = samePattern(change.repeat, moved);
  if (change.repeat && same && delta === 0) {
    return { mode: 'place', day: e.day, endDay: end(e.day), repeat: withUntil(rule, change.repeat.until), resets: [] };
  }
  const live = exceptions.filter((x) => x.data.eventId === event.id && x.data.deletedAt == null);
  // An evening that both of you already said yes to is the past, even when it was today's.
  const kept = (o: Pick<OccState, 'happenedAt' | 'keptAt'>): boolean => !!(o.happenedAt || o.keptAt);
  const settled = live.some((x) => x.data.occDay === today && kept(x.data)) || (e.day === today && !!e.firstRef && kept(e));
  const from = settled ? addDays(today, 1) : today;
  // Moving a rhythm to earlier days never plans something for a day that has gone.
  const shape = (base: LocalDay, single: LocalDay): SeriesShape | null => (change.repeat
    ? startingFrom(from, normalizeSeries(base, end(base), same ? withUntil(moved, change.repeat.until) : change.repeat))
    : { day: single, endDay: end(single), repeat: null });
  if (e.day >= from) {
    const next = shape(addDays(e.day, delta), change.day);
    return next ? { mode: 'place', ...next, resets: live.map((x) => x.id) } : { mode: 'empty' };
  }
  const cut = firstOccurrence(rule, from);
  if (!cut) return { mode: 'finished' };
  const base = addDays(cut, delta);
  const next = shape(base, change.occDay >= cut ? change.day : base < from ? from : base);
  if (!next) return { mode: 'empty' };
  return {
    mode: 'split', until: addDays(cut, -1), ...next,
    resets: live.filter((x) => x.data.occDay >= cut).map((x) => x.id),
  };
}

export function withUntil(rule: Rule, until: LocalDay | undefined): Rule {
  const { until: _old, ...rest } = rule;
  return until ? { ...rest, until } : rest;
}

/** Exceptions that point at a day their rule no longer produces (left behind by an offline race). */
export function orphans(events: readonly Row<CalEvent>[], exceptions: readonly Row<CalException>[]): string[] {
  const rules = new Map(events.map((e) => [e.id, e.data.repeat ?? null]));
  return exceptions
    .filter((x) => {
      if (x.data.deletedAt != null || !rules.has(x.data.eventId)) return false;
      const rule = rules.get(x.data.eventId);
      return !rule || !isOccurrence(rule, x.data.occDay);
    })
    .map((x) => x.id);
}

/** A yearly date's day in a given year (29 February falls on the 28th in other years). */
export const inYear = (day: LocalDay, year: number): LocalDay =>
  clampMonthDay(year, Number(day.slice(5, 7)), Number(day.slice(8)));
