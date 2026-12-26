// What the screens read: one shared view of the calendar, held in a context by App.tsx.
import { createContext, use, useEffect, useMemo, useRef, useState } from 'react';
import { now, useCollection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { milestones } from '@/kits/us-common-kit';
import { addDays } from '@/kits/us-plan-kit';
import {
  EVENTS, EXCEPTIONS, SETTING, SOMEDAY, exceptionId, isWrapped, routes, type LocalDay, type Occ, type Row, type SlotIndex, type SomedayIdea,
} from '../model';
import { expand, findOcc, nextOccDay } from '../logic/expand';
import { faceOf, type Face } from '../logic/face';
import { backFromTrip, outcomeFrom, outcomeView } from '../logic/outcome';
import { dayMarks, prepProgress, shelfCards, visibleSlots, type DateCard, type DayMark } from '../logic/shelf';
import { instantsOf } from '../logic/time';
import { toRows } from './core';
import { myReminders, useReminderRunner, type MyReminder } from './runner';
import { trayIdeas } from './store';

export type Calendar = ReturnType<typeof useReminderRunner> & {
  ideas: Row<SomedayIdea>[];
  placed: Row<SomedayIdea>[];
  face(o: Occ): Face;
  marks(from: LocalDay, to: LocalDay): DayMark[];
  coming: DateCard[];
  passed: DateCard[];
  /** notes this phone may know about */
  slots: Row<SlotIndex>[];
  prepOf(dateId: string, occ: LocalDay): { done: number; total: number };
};

export const CalendarContext = createContext<Calendar | null>(null);
export function useCalendar(): Calendar {
  const c = use(CalendarContext);
  if (!c) throw new Error('us-calendar: useCalendar() needs the provider in App.tsx');
  return c;
}

export function useCalendarValue(): Calendar {
  const base = useReminderRunner();
  const someday = useCollection<SomedayIdea>(SOMEDAY);
  const tray = useMemo(() => trayIdeas(toRows(someday.docs), base.events), [someday.docs, base.events]);
  return useMemo<Calendar>(() => {
    const { me, today, dates, plans, prep, profile } = base;
    const shelf = shelfCards(dates, today);
    const since = profile.togetherSince;
    return {
      ...base,
      ideas: tray.open,
      placed: tray.placed,
      face: (o) => faceOf(o, me.id, plans),
      marks: (from, to) => dayMarks(dates, since ? milestones(since, from, to) : [], from, to),
      coming: shelf.coming,
      passed: shelf.passed,
      slots: visibleSlots(prep, me.id, today),
      prepOf: (dateId, occ) => prepProgress(prep, dateId, occ, me.id),
    };
  }, [base, tray]);
}

/** Settings read a stored `null` as "never set", so "None" is kept as -1. */
const NO_REMINDER = -1;
export function useDefaultRemind(): [number | null, (minutes: number | null) => void] {
  const [stored, set] = useMySetting<number>(SETTING.defaultRemind, 60);
  return [stored === NO_REMINDER ? null : stored, (minutes) => void set(minutes ?? NO_REMINDER)];
}

/** Every occurrence that touches the range; `cap` per repeating plan. */
export function useOccs(from: LocalDay, to: LocalDay, cap?: number): Occ[] {
  const { events, exceptions } = useCalendar();
  return useMemo(() => expand(events, exceptions, from, to, cap), [events, exceptions, from, to, cap]);
}

export type OccLookup =
  | { status: 'loading' }
  | { status: 'found'; occ: Occ }
  /** soft-deleted: it can be put back */
  | { status: 'removed'; eventId: string; occDay?: LocalDay }
  /** a series opened without a day, or on a day it does not have: go there instead */
  | { status: 'redirect'; path: string }
  | { status: 'missing' };

/** `first`: opened through the plan's own ref, which for a former one-off means the day it had then. */
export function useOcc(eventId: string, occDay: LocalDay | null, first = false): OccLookup {
  const { events, exceptions, today, loading } = useCalendar();
  return useMemo<OccLookup>(() => {
    const ev = events.find((e) => e.id === eventId);
    if (!ev) return { status: loading ? 'loading' : 'missing' };
    if (ev.data.deletedAt != null) return { status: 'removed', eventId };
    const exc = occDay ? exceptions.find((x) => x.id === exceptionId(eventId, occDay)) : undefined;
    const occ = findOcc(ev, occDay, exc);
    if (occ) return { status: 'found', occ };
    if (!ev.data.repeat) return { status: 'redirect', path: routes.event(eventId) };
    if (occDay && exc?.data.cancelled && exc.data.deletedAt == null) return { status: 'removed', eventId, occDay };
    if (first && !occDay && ev.data.firstRef) return { status: 'redirect', path: routes.event(eventId, ev.data.day) };
    const next = nextOccDay(ev, exceptions, today);
    return next && next !== occDay ? { status: 'redirect', path: routes.event(eventId, next) } : { status: 'missing' };
  }, [events, exceptions, today, loading, eventId, occDay, first]);
}

/** Re-renders every half minute, for "in 25 min" and "has it ended". */
export function useNowTick(ms = 30_000): number {
  const [t, setT] = useState(() => now());
  useEffect(() => {
    const timer = setInterval(() => setT(now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return t;
}

export type Banner =
  | { type: 'date'; key: string; card: DateCard }
  | { type: 'note'; key: string; slot: Row<SlotIndex>; title: string }
  | { type: 'reveal'; key: string; occ: Occ; past: boolean }
  | { type: 'reminder'; key: string; reminder: MyReminder }
  | { type: 'outcome'; key: string; occ: Occ }
  | { type: 'trip'; key: string; occ: Occ };

/** Home's banners in the order of spec 3.1. */
export function useBanners(isNoteOpen: (env: string) => boolean): Banner[] {
  const c = useCalendar();
  const at = useNowTick();
  return useMemo(() => {
    const out: Banner[] = [];
    for (const card of c.coming) if (card.inDays === 0) out.push({ type: 'date', key: `d.${card.date.id}`, card });
    for (const slot of c.slots) {
      if (slot.data.by === c.me.id || slot.data.occ < addDays(c.today, -14) || !isNoteOpen(slot.data.env)) continue;
      const d = c.dates.find((x) => x.id === slot.data.dateId);
      if (d) out.push({ type: 'note', key: `n.${slot.id}`, slot, title: d.title });
    }
    for (const reminder of myReminders(c, c.headsUp, (id) => c.sent.get(id)?.closed === true)) {
      out.push({ type: 'reminder', key: reminder.id, reminder });
    }
    const past = expand(c.events, c.exceptions, outcomeFrom(c.today), c.today);
    for (const occ of past) {
      if (isWrapped(occ) && occ.surprise!.by === c.me.id && occ.day <= c.today) {
        out.push({ type: 'reveal', key: `s.${occ.key}`, occ, past: instantsOf(occ, c.tz).endAt <= at });
      }
    }
    for (const occ of [...past].reverse()) if (outcomeView(occ, c.me.id, at, c.tz).card) out.push({ type: 'outcome', key: `o.${occ.key}`, occ });
    for (const occ of [...past].reverse()) if (backFromTrip(occ, c.me.id, at, c.tz)) out.push({ type: 'trip', key: `t.${occ.key}`, occ });
    return out;
  }, [c, at, isNoteOpen]);
}

/** "Calendar updated", politely and once per burst, when something of my partner's arrives. */
export function useArrivalNotice(): string {
  const { me } = useCalendar();
  const { docs } = useCollection(EXCEPTIONS);
  const events = useCollection(EVENTS);
  const newest = useMemo(
    () => [...docs, ...events.docs].reduce((max, d) => (d.updatedBy !== me.id && d.updatedAt > max ? d.updatedAt : max), 0),
    [docs, events.docs, me.id],
  );
  const seen = useRef<number | null>(null);
  const [text, setText] = useState('');
  useEffect(() => {
    const before = seen.current;
    seen.current = newest;
    if (before === null || before === 0 || newest <= before) return;
    const say = setTimeout(() => setText('Calendar updated'), 600);
    const hush = setTimeout(() => setText(''), 5000);
    return () => {
      clearTimeout(say);
      clearTimeout(hush);
    };
  }, [newest]);
  return text;
}
