// Runs while a phone has the Calendar or the Home widget open: reminders, heads-ups, note gifts, trip keepsakes and
// a little housekeeping (spec 4.11, 4.13). Best effort by design; Settings says so in plain words.
import { useEffect, useMemo, useRef } from 'react';
import { db, now, useCollection, useConnection } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify, settings, useSpaceSetting } from '@/core/services';
import { toast } from '@/core/ui';
import { keep } from '@/kits/us-common-kit';
import { addDays, purgeRemoved, softDelete } from '@/kits/us-plan-kit';
import { useEnvelopes } from '@/kits/us-seal-kit';
import {
  EVENTS, EXCEPTIONS, FEATURE, HEADS_UP_DEFAULT, LEDGER_KEEP_DAYS, PREP, PURGE_DAYS, RUNNER_TICK_MS, SENT, SETTING, SLOTS, SOMEDAY, isWrapped,
  occRoute, routes, type CalException, type LocalDay, type Occ, type PrepDoc, type Row, type SentMark, type SlotBody, type SlotIndex,
} from '../model';
import { expand, orphans } from '../logic/expand';
import { needsTripKeepsake } from '../logic/outcome';
import {
  dueHeadsUps, dueReminders, headsUpLine, noteGiftId, pickNearest, reminderLine, type Due, type RemindCtx,
} from '../logic/remind';
import { movedSlots, visibleSlots } from '../logic/shelf';
import { wallAt } from '../logic/time';
import { background, toRows, useCalendarCore, type CalendarCore } from './core';
import { followDate, labelFor } from './dates';
import { flushDigest, setDigestPeople } from './digest';
import { keepsakeOf, patchOccState } from './store';
import type { KeyDate } from '@/kits/us-common-kit';

const DAY = 86_400_000;
/** The kit's shared profile. Only waited for: a note must not follow a day that has not arrived yet. */
const PROFILE = 'us-common-kit.profile';
const SWEEP_MAX = 50;
/** A trip keepsake is still written when nobody opened the app for a while after coming home. */
const TRIP_LOOKBACK_DAYS = 90;

interface Live { core: CalendarCore; headsUp: number[]; prep: Row<PrepDoc>[]; online: boolean }

const ctxOf = (core: CalendarCore): RemindCtx => ({ now: now(), members: core.members, zoneOf: core.zoneOf });

export interface MyReminder { id: string; line: string; path: string; startAt: number; timed: boolean; emoji: string }

const occDue = (core: CalendarCore): Due<Occ>[] =>
  dueReminders(expand(core.events, core.exceptions, addDays(core.today, -1), addDays(core.today, 8)), ctxOf(core));

const isOver = (d: Due<Occ | KeyDate>, timed: boolean): boolean => timed && now() >= d.startAt;

/** The reminders this phone shows as banners right now: nearest per plan, not closed, not started yet. */
export function myReminders(core: CalendarCore, headsUp: readonly number[], closed: (id: string) => boolean): MyReminder[] {
  const mine = <T,>(list: Due<T>[]): Due<T>[] => list.filter((d) => d.member === core.me.id);
  const plans = pickNearest(mine(occDue(core)), (d) => d.subject.key).fire
    .filter((d) => !closed(d.id) && !isOver(d, !d.subject.allDay))
    .map((d) => ({
      id: d.id, line: reminderLine(ownTitle(d, core), core.today), path: occRoute(d.subject), startAt: d.startAt, timed: !d.subject.allDay,
      emoji: isWrapped(d.subject) ? '🎁' : d.subject.emoji ?? '⏰',
    }));
  const dates = pickNearest(mine(dueHeadsUps(core.dates, headsUp, core.today, ctxOf(core))), (d) => d.subject.id).fire
    // On the day itself the "Today" banner speaks instead.
    .filter((d) => !closed(d.id) && now() < d.startAt)
    .map((d) => ({ id: d.id, line: headsUpLine(d.subject, wallAt(d.startAt, core.tz).day, core.today), path: routes.date(d.subject.id), startAt: d.startAt, timed: false, emoji: d.subject.emoji ?? '⏳' }));
  return [...plans, ...dates].sort((a, b) => a.startAt - b.startAt);
}
export const closeReminder = (id: string): void => background('closing a reminder', db.merge(SENT, id, { at: now(), shown: true, closed: true }));

function deliver<T extends Occ | KeyDate>(due: Due<T>[], keyOf: (d: Due<T>) => string, line: (d: Due<T>, today: LocalDay) => string, path: (d: Due<T>) => string, core: CalendarCore): void {
  const { fire, quiet } = pickNearest(due, keyOf);
  const mark = (id: string): SentMark | undefined => db.get<SentMark>(SENT, id)?.data;
  for (const d of quiet) {
    if (!mark(d.id)) background('noting a reminder', db.set(SENT, d.id, { at: now(), ...(d.member === core.me.id ? { shown: true } : {}) }));
  }
  for (const d of fire) {
    const seen = mark(d.id);
    if (d.member === core.me.id) {
      if (seen?.shown) continue;
      // When my partner's phone already told my inbox, the banner alone is enough.
      if (!seen) toast(line(d, core.today), { icon: '⏰', key: d.id });
      background('noting a reminder', db.merge(SENT, d.id, { at: now(), shown: true }));
    } else if (!seen && core.partner) {
      const theirDay = wallAt(now(), core.zoneOf(d.member)).day;
      background('a reminder', notify.partner({ feature: FEATURE, kind: 'info', title: line(d, theirDay), link: link(FEATURE, path(d)), key: d.id }));
      background('noting a reminder', db.set(SENT, d.id, { at: now() }));
    }
  }
}

/** On the day of a key date, tells my partner that a note of mine is waiting in it. */
function giveNotes({ core, prep }: Live): void {
  if (!core.partner) return;
  const theirDay = wallAt(now(), core.zoneOf(core.partner.id)).day;
  for (const r of prep) {
    if (r.data.t !== 'slot' || r.data.by !== core.me.id || r.data.occ > theirDay || r.data.occ < addDays(theirDay, -7)) continue;
    const id = noteGiftId(r.id);
    if (db.get(SENT, id)) continue;
    const dateId = r.data.dateId;
    const title = core.dates.find((d) => d.id === dateId)?.title;
    if (!title) continue;
    background('a note gift', notify.partner({
      feature: FEATURE, kind: 'gift', title: `${core.me.name} tucked something into ${title}`, link: link(FEATURE, routes.date(dateId)), key: id,
    }));
    background('noting a gift', db.set(SENT, id, { at: now() }));
  }
}

async function keepTrips(core: CalendarCore): Promise<void> {
  const done = expand(core.events, core.exceptions, addDays(core.today, -TRIP_LOOKBACK_DAYS), core.today)
    .filter((o) => needsTripKeepsake(o, now(), core.tz)).slice(0, SWEEP_MAX);
  for (const o of done) {
    await keep(keepsakeOf(o));
    patchOccState(o, { keptAt: now() });
  }
}

let following = false;
/** My notes go where their dates go. This one needs the server, so it simply waits for the next tick offline. */
async function followMovedDates({ core, prep, online }: Live): Promise<void> {
  if (following || !online) return;
  following = true;
  try {
    if (!prep.some((r) => r.data.t === 'slot' && r.data.by === core.me.id && r.data.occ > core.today)) return;
    await db.load(SLOTS);
    const isStale = (slot: Row<SlotIndex>, title: string): boolean => {
      const label = db.get<{ label?: string }>(SLOTS, slot.data.env)?.data?.label;
      return label !== undefined && label !== labelFor(title);
    };
    for (const m of movedSlots(prep, core.allDates, core.me.id, core.today, now(), isStale)) await followDate(m.slot, m.title, m.day, core);
  } finally {
    following = false;
  }
}

async function sweep(core: CalendarCore): Promise<void> {
  const stale = new Set(orphans(core.events, core.exceptions));
  const changedAt = new Map(db.list(EVENTS).map((d) => [d.id, d.updatedAt]));
  const old = db.list<CalException>(EXCEPTIONS)
    .filter((d) => stale.has(d.id) && now() - Math.max(d.updatedAt, changedAt.get(d.data.eventId) ?? 0) > 7 * DAY).slice(0, SWEEP_MAX);
  await Promise.all(old.map((d) => softDelete(EXCEPTIONS, d.id, core.me.id)));
  const marks = db.list<SentMark>(SENT).filter((d) => now() - (d.data?.at ?? 0) > LEDGER_KEEP_DAYS * DAY).slice(0, SWEEP_MAX);
  await Promise.all(marks.map((d) => db.del(SENT, d.id)));
  for (const coll of [EVENTS, EXCEPTIONS, SOMEDAY, PREP]) await purgeRemoved(coll, { olderThanDays: PURGE_DAYS, limit: SWEEP_MAX });
}

function tick(live: Live): void {
  const { core, headsUp } = live;
  deliver(occDue(core), (d) => d.subject.key, (d, today) => reminderLine(ownTitle(d, core), today), (d) => occRoute(d.subject), core);
  deliver(dueHeadsUps(core.dates, headsUp, core.today, ctxOf(core)), (d) => d.subject.id,
    (d, today) => headsUpLine(d.subject, wallAt(d.startAt, core.zoneOf(d.member)).day, today), (d) => routes.date(d.subject.id), core);
  giveNotes(live);
  background('keeping a trip', keepTrips(core));
  background('moving a note', followMovedDates(live));
  if (settings.getMine(SETTING.lastSweep, '') !== core.today) {
    background('noting the sweep', settings.setMine(SETTING.lastSweep, core.today));
    background('housekeeping', sweep(core));
  }
}

/** My own surprise reminds me by its real name, and my partner by nothing at all. */
function ownTitle(d: Due<Occ>, core: CalendarCore): Occ {
  const plan = isWrapped(d.subject) && d.member === core.me.id ? core.plans.get(d.subject.eventId) : undefined;
  return plan ? { ...d.subject, title: plan.title, surprise: undefined } : d.subject;
}

/**
 * Mounted by the feature and by its Home widget. Returns the calendar's rows, so the widget needs no other data
 * module.
 */
export function useReminderRunner(): CalendarCore & { headsUp: number[]; prep: Row<PrepDoc>[]; sent: ReadonlyMap<string, SentMark> } {
  const core = useCalendarCore();
  const [headsUp] = useSpaceSetting<number[]>(SETTING.headsUp, HEADS_UP_DEFAULT);
  const prepDocs = useCollection<PrepDoc>(PREP);
  const sentDocs = useCollection<SentMark>(SENT);
  const prep = useMemo(() => toRows(prepDocs.docs), [prepDocs.docs]);
  const sent = useMemo(() => new Map(sentDocs.docs.map((d) => [d.id, d.data])), [sentDocs.docs]);
  const { online } = useConnection();
  const live = useRef<Live>({ core, headsUp, prep, online });
  live.current = { core, headsUp, prep, online };

  useEffect(() => setDigestPeople({ me: core.me, partner: core.partner }), [core.me, core.partner]);

  const ready = !core.loading && !prepDocs.loading && !sentDocs.loading;
  useEffect(() => {
    if (!ready) return;
    let stopped = false;
    const run = (): void => {
      if (!stopped && document.visibilityState === 'visible') tick(live.current);
    };
    // What the server knows about sent reminders must be here first, or both phones would tell the same thing twice.
    void Promise.allSettled([db.load(SENT), db.load(EVENTS), db.load(EXCEPTIONS), db.load(PREP), db.load(PROFILE)]).then(run);
    const timer = setInterval(run, RUNNER_TICK_MS);
    const onVisible = (): void => {
      if (document.visibilityState === 'hidden') flushDigest();
      else run();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', flushDigest);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', flushDigest);
      flushDigest();
    };
  }, [ready]);

  // A date that just moved takes its note along straight away, not on the next tick.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => background('moving a note', followMovedDates(live.current)), 400);
    return () => clearTimeout(timer);
  }, [ready, online, core.allDates]);

  return useMemo(() => ({ ...core, headsUp, prep, sent }), [core, headsUp, prep, sent]);
}

/** Notes tucked in for me that I can open now, newest day first. */
export function useWaitingNotes(core: CalendarCore & { prep: Row<PrepDoc>[] }): { dateId: string; title: string }[] {
  const envelopes = useEnvelopes<SlotBody>(SLOTS);
  return useMemo(() => {
    const openable = new Set(envelopes.filter((e) => !e.mine && e.state === 'openable').map((e) => e.id));
    return visibleSlots(core.prep, core.me.id, core.today)
      .filter((s) => s.data.by !== core.me.id && s.data.occ >= addDays(core.today, -14) && openable.has(s.data.env))
      .flatMap((s) => {
        const title = core.dates.find((d) => d.id === s.data.dateId)?.title;
        return title ? [{ dateId: s.data.dateId, title }] : [];
      });
  }, [envelopes, core.prep, core.me.id, core.today, core.dates]);
}
