// Calendar maths (spec 4.12 and 3.5). Pure.
import { addDays, daysInMonth, weekdayOf } from './days';
import type { Entry, LocalDay, SeaState } from './types';

type DayEntry = Pick<Entry, 'state' | 'at'>;

/** The state with the most entries that day; ties go to the state of the latest entry among the tied states. */
export function dayMain(entries: readonly DayEntry[]): SeaState | null {
  if (!entries.length) return null;
  const counts = new Map<SeaState, { n: number; latest: number }>();
  for (const e of entries) {
    const c = counts.get(e.state) ?? { n: 0, latest: -Infinity };
    counts.set(e.state, { n: c.n + 1, latest: Math.max(c.latest, e.at) });
  }
  let best: SeaState | null = null;
  let bestC = { n: 0, latest: -Infinity };
  for (const [state, c] of counts) {
    if (c.n > bestC.n || (c.n === bestC.n && c.latest > bestC.latest)) {
      best = state;
      bestC = c;
    }
  }
  return best;
}

/** One to three pips; three means three or more. */
export const pips = (count: number): number => Math.max(0, Math.min(count, 3));

/** Group entries by their local day. */
export function byDay<T extends { day: LocalDay }>(entries: readonly T[]): Map<LocalDay, T[]> {
  const map = new Map<LocalDay, T[]>();
  for (const e of entries) {
    const list = map.get(e.day);
    if (list) list.push(e);
    else map.set(e.day, [e]);
  }
  return map;
}

/**
 * Weeks of a month as rows of seven cells; cells outside the month are null.
 * weekStart: 0 = Sunday … 6 = Saturday (the locale's first weekday).
 */
export function monthGrid(month: string, weekStart = 1): (LocalDay | null)[][] {
  const first = `${month}-01`;
  const lead = (weekdayOf(first) - weekStart + 7) % 7;
  const total = daysInMonth(month);
  const cells: (LocalDay | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 0; d < total; d++) cells.push(addDays(first, d));
  while (cells.length % 7) cells.push(null);
  const rows: (LocalDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** Weekday initials in display order for a given first weekday. */
export function weekdayHeads(weekStart = 1): string[] {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return Array.from({ length: 7 }, (_, i) => names[(weekStart + i) % 7]);
}
