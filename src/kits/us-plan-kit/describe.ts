// Words for a repeat rule ("every 2 weeks on Thu", "14 days after done"). English only in v1; the word lists
// live in parse/lexicon.ts so a locale pack can replace them. Pure.
import { partsOf, weekdayOf } from './days';
import { MONTH_ABBR, WEEKDAY_ABBR } from './parse/lexicon';
import { normalizeRepeat } from './repeat';
import type { LocalDay, RepeatRule } from './types';

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 22nd, 23rd … 31st. */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  const ones = n % 10;
  return `${n}${ones === 1 ? 'st' : ones === 2 ? 'nd' : ones === 3 ? 'rd' : 'th'}`;
}

/** '12 Mar' (or '12 Mar 2027' with the year). */
export function shortDate(d: LocalDay, withYear = false): string {
  const p = partsOf(d);
  return `${p.d} ${MONTH_ABBR[p.m - 1]}${withYear ? ` ${p.y}` : ''}`;
}

/** 'Thu 14 Jan'. */
export function weekdayDate(d: LocalDay): string {
  return `${WEEKDAY_ABBR[weekdayOf(d)]} ${shortDate(d)}`;
}

function everyUnit(every: number, unit: string, allowOther: boolean): string {
  if (every === 1) return `every ${unit}`;
  if (every === 2 && allowOther) return `every other ${unit}`;
  return `every ${every} ${unit}s`;
}

function listWeekdays(weekdays: readonly number[]): string {
  const mondayFirst = [...weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((w) => WEEKDAY_ABBR[w]);
  if (mondayFirst.length <= 1) return mondayFirst.join('');
  return `${mondayFirst.slice(0, -1).join(', ')} & ${mondayFirst[mondayFirst.length - 1]}`;
}

/** "every 2 weeks on Thu", "every month on the last day", "14 days after done". */
export function describeRepeat(rule: RepeatRule): string {
  const r = normalizeRepeat(rule);
  if (r.mode === 'after-done') return `${r.every} ${r.unit}${r.every === 1 ? '' : 's'} after done`;
  let text: string;
  if (r.unit === 'day') {
    text = everyUnit(r.every, 'day', true);
  } else if (r.unit === 'week') {
    const days = r.weekdays ?? [weekdayOf(r.anchor)];
    const key = days.join('');
    if (r.every === 1 && key === '12345') text = 'every weekday';
    else if (r.every === 1 && key === '06') text = 'every weekend';
    else text = `${everyUnit(r.every, 'week', true)} on ${listWeekdays(days)}`;
  } else if (r.unit === 'month') {
    const md = r.monthDay ?? partsOf(r.anchor).d;
    text = `${everyUnit(r.every, 'month', false)} on the ${md === 'last' ? 'last day' : ordinal(md)}`;
  } else {
    text = `${everyUnit(r.every, 'year', false)} on ${shortDate(r.anchor)}`;
  }
  return r.until === undefined ? text : `${text} until ${shortDate(r.until, true)}`;
}
