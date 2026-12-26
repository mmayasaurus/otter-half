// The agenda: days with something on them, multi-day plans once, month dividers (spec 3.3).
import type { LocalDay, Occ } from '../model';
import type { DayMark } from './shelf';
import { dayText, monthName, shownUntil } from './time';
import { diffDays } from '@/kits/us-plan-kit';

export interface AgendaDay {
  day: LocalDay;
  heading: string;
  /** set on the first day of a month that differs from the previous group's */
  month?: string;
  marks: DayMark[];
  occs: Occ[];
}

export function agendaHeading(day: LocalDay, today: LocalDay): string {
  const n = diffDays(day, today);
  const text = dayText(day, today);
  return n === 0 ? `Today · ${text}` : n === 1 ? `Tomorrow · ${text}` : text;
}

/** Where a multi-day plan is listed: under its first day, or under Today while it is running. */
export function agendaDay(o: Pick<Occ, 'day' | 'endDay' | 'allDay' | 'start' | 'end'>, from: LocalDay, today: LocalDay): LocalDay {
  if (o.day <= today && shownUntil(o) >= today && today >= from) return today;
  return o.day < from ? from : o.day;
}

export function groupAgenda(occs: readonly Occ[], marks: readonly DayMark[], from: LocalDay, to: LocalDay, today: LocalDay): AgendaDay[] {
  const map = new Map<LocalDay, AgendaDay>();
  const at = (day: LocalDay): AgendaDay => {
    let g = map.get(day);
    if (!g) map.set(day, (g = { day, heading: agendaHeading(day, today), marks: [], occs: [] }));
    return g;
  };
  for (const m of marks) if (m.day >= from && m.day <= to) at(m.day).marks.push(m);
  for (const o of occs) {
    const day = agendaDay(o, from, today);
    if (day <= to && shownUntil(o) >= from) at(day).occs.push(o);
  }
  const days = [...map.values()].sort((a, b) => (a.day < b.day ? -1 : 1));
  let month = (days[0]?.day ?? today).slice(0, 7);
  for (const g of days) {
    if (g.day.slice(0, 7) !== month) {
      month = g.day.slice(0, 7);
      g.month = month.slice(0, 4) === today.slice(0, 4) ? monthName(g.day) : `${monthName(g.day)} ${g.day.slice(0, 4)}`;
    }
  }
  return days;
}
