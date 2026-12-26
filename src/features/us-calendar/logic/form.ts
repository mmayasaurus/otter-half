// The event editor's state and rules, without React (spec 3.5, 4.1, 4.4, 4.8).
import { addDays, diffDays, firstOccurrence, isLocalDay } from '@/kits/us-plan-kit';
import {
  ALLDAY_OFFSETS, DRESS_MAX, FIRST_DAY, HINT_MAX, LAST_DAY, NOTES_MAX, PLACE_MAX, REMIND_MAX, SPAN_MAX_DAYS, TIMED_OFFSETS, TITLE_MAX,
  type CalEvent, type Clock, type EventFields, type EventKind, type LocalDay, type MemberId, type Occ, type Rule, type SurprisePlan, type UsRef, type Who,
} from '../model';
import { shiftRule } from './expand';
import { addClock, defaultStart, minutesOf } from './time';

export interface Wrap {
  keep: 'hours' | 'day';
  /** the planner picked "These hours" or "The whole day"; until then it follows the plan */
  chosen: boolean;
  start: Clock;
  end: Clock;
  dress: string;
  hint: string;
}
export interface Form {
  title: string;
  kind: EventKind;
  who: Who;
  emoji: string | null;
  allDay: boolean;
  /** '' while the picker is empty */
  day: LocalDay | '';
  endDay: LocalDay | null;
  /** the end day was only added because the end is past midnight */
  overnight: boolean;
  start: Clock;
  end: Clock | null;
  tz: string;
  repeat: Rule | null;
  place: string;
  remind: number[];
  remindWho: Who | null;
  notes: string;
  /** the shared half of a surprise; null for an ordinary plan */
  wrap: Wrap | null;
}

export interface FormCtx {
  me: MemberId;
  today: LocalDay;
  nowClock: Clock;
  tz: string;
  /** my default reminder for timed plans; null for none */
  defaultRemind: number | null;
}

const cut = (s: string | null | undefined, max: number): string => Array.from(s ?? '').slice(0, max).join('');
const defaults = (c: FormCtx): number[] => (c.defaultRemind === null ? [] : [c.defaultRemind]);

export function blankForm(c: FormCtx, day: LocalDay | '' = c.today): Form {
  return {
    title: '', kind: 'plain', who: 'both', emoji: null, allDay: false, day, endDay: null, overnight: false, start: defaultStart(day, c.today, c.nowClock), end: null,
    tz: c.tz, repeat: null, place: '', remind: defaults(c), remindWho: null, notes: '', wrap: null,
  };
}

/** Opened on an existing plan, or on one occurrence of a series. */
export function formOf(o: Pick<Occ, 'day' | 'endDay'> & EventFields, repeat: Rule | null, c: FormCtx): Form {
  return {
    ...blankForm(c, o.day), title: o.title, kind: o.kind, who: o.who, emoji: o.emoji ?? null, allDay: o.allDay,
    endDay: o.endDay > o.day ? o.endDay : null, start: o.start ?? defaultStart(o.day, c.today, c.nowClock), end: o.end ?? null, tz: o.tz ?? c.tz,
    repeat, place: o.place ?? '', remind: [...(o.remind ?? [])], remindWho: o.remindWho && o.remindWho !== o.who ? o.remindWho : null, notes: o.notes ?? '',
  };
}

export function formOfPlan(plan: SurprisePlan, shared: Occ, c: FormCtx): Form {
  const base = formOf({ ...plan, who: 'both', endDay: plan.endDay ?? plan.day, remind: shared.remind, remindWho: null }, null, c);
  const keep = shared.surprise?.keep ?? 'day';
  return { ...base, wrap: {
    keep, chosen: keep !== keepOf(base), start: shared.start ?? base.start, end: shared.end ?? base.end ?? addClock(base.start, 120),
    dress: shared.surprise?.dress ?? '', hint: shared.surprise?.hint ?? '',
  } };
}

/** A "new-event" handoff. `minutes` is how long it takes. */
export function formOfHandoff(d: { title: string; day?: string; minutes?: number; kind?: string }, c: FormCtx): Form {
  let f = blankForm(c, d.day && isLocalDay(d.day) && d.day >= FIRST_DAY && d.day <= LAST_DAY ? d.day : '');
  f = { ...f, title: cut(d.title.trim(), TITLE_MAX) };
  f = withKind(f, d.kind === 'date' || d.kind === 'trip' ? d.kind : 'plain', c);
  return d.minutes && !f.allDay ? { ...f, end: addClock(f.start, d.minutes) } : f;
}

// ── changing one thing at a time ───────────────────────────────────────────────────────────────────────────

export function withDay(f: Form, day: LocalDay | ''): Form {
  if (!day || !f.day) return { ...f, day, repeat: day && f.repeat ? { ...f.repeat, anchor: day } : f.repeat };
  const delta = diffDays(day, f.day);
  return { ...f, day, endDay: f.endDay ? addDays(f.endDay, delta) : null, repeat: f.repeat ? shiftRule(f.repeat, delta, day) : null };
}

export function withAllDay(f: Form, allDay: boolean, c: FormCtx): Form {
  if (allDay === f.allDay) return f;
  if (!allDay) return follow(f, { ...f, allDay, start: defaultStart(f.day || c.today, c.today, c.nowClock), end: null, tz: c.tz, remind: defaults(c) });
  const remind = [...new Set(f.remind.map((m) => (m < 1440 ? 0 : m)))].sort((a, b) => a - b);
  return follow(f, { ...f, allDay, remind, end: null, endDay: f.overnight ? null : f.endDay, overnight: false });
}

export function withKind(f: Form, kind: EventKind, c: FormCtx): Form {
  if (kind === 'trip') return { ...withAllDay(f, true, c), kind };
  return { ...f, kind, who: kind === 'date' ? 'both' : f.who };
}

/** An end that is not after the start means the next day; it says so, and goes back by itself. */
function settleEnd(f: Form): Form {
  if (!f.day || !f.end) return f.overnight ? { ...f, overnight: false, endDay: null } : f;
  const early = minutesOf(f.end) <= minutesOf(f.start);
  if (early && (f.endDay === null || f.endDay <= f.day)) return { ...f, endDay: addDays(f.day, 1), overnight: true };
  if (!early && f.overnight) return { ...f, endDay: null, overnight: false };
  return f;
}
/** What a surprise asks the other one to keep free. A plan of several days takes the days; an evening past midnight does not. */
const keepOf = (f: Pick<Form, 'allDay' | 'endDay' | 'overnight'>): Wrap['keep'] => (f.allDay || (f.endDay !== null && !f.overnight) ? 'day' : 'hours');
/** The hours of the plan itself, on its own day; two of them while it has no end. */
const hoursOf = (f: Form): { start: Clock; end: Clock } =>
  ({ start: f.start, end: f.overnight && f.start < '23:55' ? '23:55' : f.end && !f.endDay ? f.end : addClock(f.start, 120) });
/** What is kept free follows the real plan until the planner says otherwise. */
function follow(before: Form, after: Form): Form {
  const w = before.wrap;
  if (!w || !after.wrap) return after;
  const was = hoursOf(before);
  const following = w.start === was.start && w.end === was.end;
  return { ...after, wrap: { ...after.wrap, ...(w.chosen ? {} : { keep: keepOf(after) }), ...(following ? hoursOf(after) : {}) } };
}
/** Edited times belong to this phone's zone, unless they are on the partner's clock. */
const retimed = (f: Form, c: FormCtx, partnerTz: string | null): string => (partnerTz && f.tz === partnerTz ? f.tz : c.tz);
export function withStart(f: Form, start: Clock, c: FormCtx, partnerTz: string | null): Form {
  const end = f.end && !f.endDay ? addClock(start, minutesOf(f.end) - minutesOf(f.start)) : f.end;
  return follow(f, settleEnd({ ...f, start, end: end && !f.endDay && end <= start ? addClock(start, 60) : end, tz: retimed(f, c, partnerTz) }));
}
export const withEnd = (f: Form, end: Clock | null, c: FormCtx, partnerTz: string | null): Form =>
  follow(f, settleEnd({ ...f, end, tz: retimed(f, c, partnerTz) }));
export const withEndDay = (f: Form, endDay: LocalDay | null): Form =>
  follow(f, settleEnd({ ...f, endDay: endDay && f.day && endDay === f.day ? null : endDay, overnight: false }));

export const offsets = (f: Pick<Form, 'allDay'>): readonly number[] => (f.allDay ? ALLDAY_OFFSETS : TIMED_OFFSETS);
export function toggleRemind(f: Form, minutes: number): Form {
  if (f.remind.includes(minutes)) return { ...f, remind: f.remind.filter((m) => m !== minutes) };
  return f.remind.length >= REMIND_MAX ? f : { ...f, remind: [...f.remind, minutes].sort((a, b) => a - b) };
}

export function withWrap(f: Form, on: boolean): Form {
  if (!on) return { ...f, wrap: null };
  return { ...f, who: 'both', repeat: null, wrap: { keep: keepOf(f), chosen: false, ...hoursOf(f), dress: '', hint: '' } };
}

// ── checking and saving ────────────────────────────────────────────────────────────────────────────────────

export const ENDS_TOO_SOON = 'That ends before the first one.';
export type Field = 'title' | 'day' | 'endDay' | 'end' | 'repeat' | 'wrap';
/** The first thing that stops a save, in one plain line. */
export function checkForm(f: Form): { field: Field; reason: string } | null {
  if (!f.title.trim()) return { field: 'title', reason: 'Give it a name first' };
  if (!f.day) return { field: 'day', reason: 'Pick a day' };
  if (f.day < FIRST_DAY || f.day > LAST_DAY) return { field: 'day', reason: 'That day is off the edge of the calendar' };
  if (f.endDay && f.endDay < f.day) return { field: 'endDay', reason: 'It has to end after it starts' };
  if (f.endDay && diffDays(f.endDay, f.day) >= SPAN_MAX_DAYS) return { field: 'endDay', reason: `At most ${SPAN_MAX_DAYS} days in one plan` };
  if (!f.allDay && f.end && !f.endDay && minutesOf(f.end) <= minutesOf(f.start)) return { field: 'end', reason: 'It has to end after it starts' };
  if (f.repeat && !firstOccurrence({ ...f.repeat, anchor: f.day }, f.day)) return { field: 'repeat', reason: ENDS_TOO_SOON };
  if (f.wrap?.keep === 'hours' && minutesOf(f.wrap.end) <= minutesOf(f.wrap.start)) return { field: 'wrap', reason: 'The free hours have to end after they start' };
  return null;
}

/** The fields as they are stored: nothing left over from a switch that is off. */
export function toFields(f: Form): EventFields {
  return {
    title: cut(f.title.trim(), TITLE_MAX), kind: f.kind, who: f.kind === 'date' ? 'both' : f.who, emoji: f.emoji, allDay: f.allDay, day: f.day,
    endDay: f.endDay && f.endDay > f.day ? f.endDay : null, start: f.allDay ? null : f.start, end: f.allDay ? null : f.end, tz: f.allDay ? null : f.tz,
    place: cut(f.place.trim(), PLACE_MAX) || null, notes: cut(f.notes.trim(), NOTES_MAX) || null, remind: f.remind,
    remindWho: f.remindWho && f.remindWho !== f.who ? f.remindWho : null,
  };
}
export const toEvent = (f: Form, more: { repeat: Rule | null; from?: UsRef | null }): CalEvent => ({ v: 1, ...toFields(f), ...more });

export function toPlan(f: Form, from: UsRef | null | undefined): SurprisePlan {
  const e = toFields(f);
  return { v: 1, title: e.title, kind: e.kind, emoji: e.emoji, day: e.day, endDay: e.endDay, allDay: e.allDay, start: e.start, end: e.end, tz: e.tz, place: e.place, notes: e.notes, ...(from ? { from } : {}) };
}
export function toFace(f: Form) {
  const w = f.wrap!;
  const e = toFields(f);
  return {
    // Keep-free hours belong to one day; a plan of several days keeps the days free.
    day: e.day, endDay: w.keep === 'day' ? e.endDay : null, keep: w.keep, start: w.start, end: w.end, tz: f.allDay ? f.tz : (e.tz ?? f.tz),
    dress: cut(w.dress.trim(), DRESS_MAX), hint: cut(w.hint.trim(), HINT_MAX), remind: f.wrap?.keep === 'day' ? [...new Set(f.remind.map((m) => (m < 1440 ? 0 : m)))] : f.remind,
  };
}
export const sameForm = (a: Form, b: Form): boolean => JSON.stringify(a) === JSON.stringify(b);
