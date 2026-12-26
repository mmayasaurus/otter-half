// The month grid: 42 cells with ownership dots and joined bars (spec 4.2). Pure layout, no React.
import { addDays, addMonths, diffDays, startOfWeek } from '@/kits/us-plan-kit';
import { FIRST_DAY, LAST_DAY, isWrapped, type LocalDay, type Occ, type Who } from '../model';
import type { DayMark } from './shelf';
import { dayLong, shownUntil } from './time';

export const LANES = 2;
export const firstOfMonth = (d: LocalDay): LocalDay => `${d.slice(0, 7)}-01`;
/** The first of the 42 cells for the month of `d`. */
export const gridStart = (d: LocalDay, weekStartsOn: 0 | 1): LocalDay => startOfWeek(firstOfMonth(d), weekStartsOn);
export const clampDay = (d: LocalDay): LocalDay => (d < FIRST_DAY ? FIRST_DAY : d > LAST_DAY ? LAST_DAY : d);
/** The same day in another month (31 → the last one there), inside the supported range. */
export const shiftMonth = (d: LocalDay, by: number): LocalDay => clampDay(addMonths(d, by));

export interface Dot { key: string; who: Who; wrapped: boolean; pending: boolean }
export interface Bar { key: string; who: Who; wrapped: boolean; startsHere: boolean; endsHere: boolean }
export interface Cell {
  day: LocalDay;
  dots: Dot[];
  bars: (Bar | null)[];
  /** plans that did not fit as a dot or a bar */
  more: number;
  /** every plan on this day */
  count: number;
}

export function layoutMonth(occs: readonly Occ[], start: LocalDay): Cell[] {
  const singles: Occ[][] = Array.from({ length: 42 }, () => []);
  const cells: Cell[] = Array.from({ length: 42 }, (_, i) => ({
    day: addDays(start, i), dots: [], bars: new Array<Bar | null>(LANES).fill(null), more: 0, count: 0,
  }));
  const spans: Occ[] = [];
  for (const o of occs) {
    if (shownUntil(o) !== o.day) spans.push(o);
    else {
      const i = diffDays(o.day, start);
      if (i >= 0 && i < 42) singles[i].push(o);
    }
  }
  spans.sort((a, b) => (a.day !== b.day ? (a.day < b.day ? -1 : 1) : diffDays(b.endDay, b.day) - diffDays(a.endDay, a.day) || (a.key < b.key ? -1 : 1)));

  for (let row = 0; row < 6; row++) {
    const lo = row * 7;
    const hi = lo + 6;
    const free = new Array<number>(LANES).fill(lo); // the first free cell of each lane in this row
    for (const o of spans) {
      const a = Math.max(lo, diffDays(o.day, start));
      const b = Math.min(hi, diffDays(o.endDay, start));
      if (a > b) continue;
      const lane = free.findIndex((f) => f <= a);
      for (let i = a; i <= b; i++) {
        cells[i].count += 1;
        if (lane < 0) cells[i].more += 1;
        else {
          cells[i].bars[lane] = {
            key: o.key, who: o.who, wrapped: isWrapped(o), startsHere: cells[i].day === o.day, endsHere: cells[i].day === o.endDay,
          };
        }
      }
      if (lane >= 0) free[lane] = b + 1;
    }
  }

  singles.forEach((list, i) => {
    const shown = list.length > 3 ? 2 : list.length;
    cells[i].dots = list.slice(0, shown).map((o) => ({ key: o.key, who: o.who, wrapped: isWrapped(o), pending: o.pending }));
    cells[i].more += list.length - shown;
    cells[i].count += list.length;
  });
  return cells;
}

/** "Friday 13 June, 2 plans, Sam's birthday, selected". */
export function cellLabel(cell: Pick<Cell, 'day' | 'count'>, marks: readonly DayMark[], opts: { selected?: boolean; today?: boolean } = {}): string {
  const parts = [dayLong(cell.day)];
  if (opts.today) parts.push('today');
  if (cell.count > 0) parts.push(cell.count === 1 ? '1 plan' : `${cell.count} plans`);
  for (const m of marks) parts.push(m.title);
  if (opts.selected) parts.push('selected');
  return parts.join(', ');
}
