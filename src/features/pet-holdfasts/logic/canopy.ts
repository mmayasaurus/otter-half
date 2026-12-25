// How far up the light is, and how to say so (spec 4.2). Pure.
import type { Schedule } from '@/kits/pet-cove-kit';
import { GOAL } from './constants';
import type { HoldfastMode } from './types';

/** Expected occasions per week. */
function occasions(s: Schedule): number {
  switch (s.kind) {
    case 'daily': return 7;
    case 'weekdays': return Math.max(1, new Set(s.weekdays ?? []).size);
    case 'times-per-week': return Math.max(1, s.times ?? 1);
    case 'every-n-days': return 7 / Math.max(1, s.n ?? 2);
    default: return 2;
  }
}

/** Spans a week when both take part. */
export const spansPerWeek = (s: Schedule, mode: HoldfastMode): number => occasions(s) * (mode === 'either' ? 1 : 2);

/** Spans to the canopy. Computed once, at planting. */
export function canopySpans(s: Schedule, mode: HoldfastMode): number {
  return Math.min(GOAL.max, Math.max(GOAL.min, Math.round(spansPerWeek(s, mode) * GOAL.weeks)));
}

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function previewLine(s: Schedule, mode: HoldfastMode): string {
  const weeks = Math.ceil(canopySpans(s, mode) / spansPerWeek(s, mode) - 1e-9);
  const span = weeks < 5 ? 'About a month' : weeks <= 12 ? `About ${NUMBER[weeks]} weeks` : 'A few months';
  return `${span} of a steady rhythm to reach the canopy.`;
}

const DAY_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const listed = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** Monday first, as the picker shows them. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** "3 times a week, evenings" */
export function scheduleWords(s: Schedule): string {
  const part = s.part && s.part !== 'any' ? `, ${s.part}s` : '';
  const when = ((): string => {
    switch (s.kind) {
      case 'daily': return 'Every day';
      case 'weekdays': {
        const days = WEEK_ORDER.filter((d) => s.weekdays?.includes(d));
        if (days.length === 7) return 'Every day';
        if (days.length === 5 && !days.includes(6) && !days.includes(0)) return 'Weekdays';
        return listed(days.map((d) => DAY_NAMES[d]));
      }
      case 'times-per-week': return s.times === 1 ? 'Once a week' : s.times === 2 ? 'Twice a week' : `${s.times ?? 1} times a week`;
      case 'every-n-days': return s.n === 7 ? 'Every week' : s.n === 14 ? 'Every two weeks' : s.n === 2 ? 'Every other day' : `Every ${s.n ?? 2} days`;
      default: return 'Whenever';
    }
  })();
  return when + part;
}
