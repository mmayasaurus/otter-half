// Which reminders are due right now, for whom, and what they say (spec 4.11). Best effort: see Settings.
import { addDays, diffDays } from '@/kits/us-plan-kit';
import { nextKeyDate, type KeyDate } from '@/kits/us-common-kit';
import {
  ALLDAY_REMIND_CLOCK, WRAPPED_TITLE, isWrapped, seatOf, type LocalDay, type MemberId, type Occ, type Who,
} from '../model';
import { clockText, dayText, instantsOf, phoneIsTwelveHour, zonedToInstant } from './time';

export interface RemindCtx {
  now: number;
  members: readonly MemberId[];
  /** each member's zone */
  zoneOf(m: MemberId): string;
}

/** Every mark of one occurrence starts with this; without a day, every mark of the whole plan. */
export const ledgerPrefix = (eventId: string, occDay?: LocalDay | null): string =>
  `r.${eventId}.${occDay === undefined ? '' : `${occDay ?? '0'}.`}`;
/**
 * The mark of one reminder. The moment the plan starts is part of it, so a plan that moves after its reminder went out
 * reminds again: the day for all-day plans (both phones must agree on it), the instant in minutes for timed ones.
 */
export const ledgerId = (o: Pick<Occ, 'eventId' | 'occDay' | 'allDay' | 'day'>, startAt: number, offset: number, seat: 0 | 1): string =>
  `${ledgerPrefix(o.eventId, o.occDay)}${o.allDay ? o.day : Math.round(startAt / 60_000).toString(36)}.${offset}.${seat}`;
export const headsUpId = (dateId: string, occ: LocalDay, daysBefore: number, seat: 0 | 1): string =>
  `k.${dateId}.${occ}.${daysBefore}.${seat}`;
export const noteGiftId = (slot: string): string => `n.${slot}`;

export const recipients = (who: Who, members: readonly MemberId[]): MemberId[] =>
  who === 'both' ? [...members] : members.filter((m) => m === who);

export interface Due<T> {
  id: string;
  member: MemberId;
  subject: T;
  /** minutes before (events) or days before (key dates) */
  offset: number;
  remindAt: number;
  startAt: number;
  endAt: number;
}

/** Every reminder whose time has come while its plan has not ended. */
export function dueReminders(occs: readonly Occ[], c: RemindCtx): Due<Occ>[] {
  const out: Due<Occ>[] = [];
  for (const o of occs) {
    for (const member of recipients(o.remindWho, c.members)) {
      const tz = c.zoneOf(member);
      const { startAt, endAt } = instantsOf(o, tz);
      for (const offset of o.remind) {
        const remindAt = o.allDay
          ? zonedToInstant(addDays(o.day, -Math.round(offset / 1440)), ALLDAY_REMIND_CLOCK, tz)
          : startAt - offset * 60_000;
        if (remindAt <= c.now && c.now < endAt) {
          out.push({ id: ledgerId(o, startAt, offset, seatOf(member, c.members)), member, subject: o, offset, remindAt, startAt, endAt });
        }
      }
    }
  }
  return out;
}

/** Heads-ups before key dates, at 09:00 where each person is. A birthday is only announced to the other one. */
export function dueHeadsUps(dates: readonly KeyDate[], daysBefore: readonly number[], today: LocalDay, c: RemindCtx): Due<KeyDate>[] {
  const out: Due<KeyDate>[] = [];
  for (const d of dates) {
    if (d.deletedAt != null) continue;
    const next = nextKeyDate(d, today);
    if (next.inDays < 0) continue;
    const people = d.kind === 'birthday' && d.who !== 'both' ? c.members.filter((m) => m !== d.who) : [...c.members];
    for (const member of people) {
      const tz = c.zoneOf(member);
      const startAt = zonedToInstant(next.day, '00:00', tz);
      const endAt = zonedToInstant(addDays(next.day, 1), '00:00', tz);
      for (const n of daysBefore) {
        const remindAt = zonedToInstant(addDays(next.day, -n), ALLDAY_REMIND_CLOCK, tz);
        if (remindAt <= c.now && c.now < endAt) {
          out.push({ id: headsUpId(d.id, next.day, n, seatOf(member, c.members)), member, subject: d, offset: n, remindAt, startAt, endAt });
        }
      }
    }
  }
  return out;
}

/** Per plan and person only the nearest due reminder speaks; earlier ones are just noted as done. */
export function pickNearest<T>(due: readonly Due<T>[], keyOf: (d: Due<T>) => string): { fire: Due<T>[]; quiet: Due<T>[] } {
  const best = new Map<string, Due<T>>();
  for (const d of due) {
    const k = `${keyOf(d)}|${d.member}`;
    const cur = best.get(k);
    if (!cur || d.offset < cur.offset) best.set(k, d);
  }
  const fire = [...best.values()];
  const chosen = new Set(fire);
  return { fire, quiet: due.filter((d) => !chosen.has(d)) };
}

const nearDay = (day: LocalDay, today: LocalDay): string => {
  const n = diffDays(day, today);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : dayText(day, today);
};

/** "Today 7 pm: Dinner at Luca's" — states the time, never a gap that could go stale. */
export function reminderLine(o: Occ, today: LocalDay, h12 = phoneIsTwelveHour()): string {
  const title = isWrapped(o) ? WRAPPED_TITLE : o.title;
  const time = !o.allDay && o.start ? ` ${clockText(o.start, h12)}` : '';
  return `${nearDay(o.day, today)}${time}: ${title}`;
}

export function headsUpLine(d: Pick<KeyDate, 'title'>, occ: LocalDay, today: LocalDay): string {
  const n = diffDays(occ, today);
  return `${n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`}: ${d.title}`;
}
