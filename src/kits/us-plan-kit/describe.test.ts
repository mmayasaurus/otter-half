import { describe, expect, it } from 'vitest';
import { describeRepeat, ordinal } from './describe';
import { parseQuickAdd } from './parse/quickAdd';
import { firstOccurrence, normalizeRepeat } from './repeat';
import type { RepeatRule, ScheduleRule } from './types';

const s = (r: Omit<ScheduleRule, 'mode'>): RepeatRule => ({ mode: 'schedule', ...r });
const a = '2027-01-14'; // Thursday

const ROWS: [RepeatRule, string][] = [
  [s({ every: 1, unit: 'day', anchor: a }), 'every day'],
  [s({ every: 2, unit: 'day', anchor: a }), 'every other day'],
  [s({ every: 5, unit: 'day', anchor: a }), 'every 5 days'],
  [s({ every: 1, unit: 'week', anchor: a }), 'every week on Thu'],
  [s({ every: 2, unit: 'week', weekdays: [4], anchor: a }), 'every other week on Thu'],
  [s({ every: 3, unit: 'week', weekdays: [4], anchor: a }), 'every 3 weeks on Thu'],
  [s({ every: 1, unit: 'week', weekdays: [5, 3, 1], anchor: '2027-01-15' }), 'every week on Mon, Wed & Fri'],
  [s({ every: 1, unit: 'week', weekdays: [0, 4], anchor: a }), 'every week on Thu & Sun'],
  [s({ every: 1, unit: 'week', weekdays: [1, 2, 3, 4, 5], anchor: a }), 'every weekday'],
  [s({ every: 1, unit: 'week', weekdays: [0, 6], anchor: '2027-01-16' }), 'every weekend'],
  [s({ every: 2, unit: 'week', weekdays: [0, 6], anchor: '2027-01-16' }), 'every other week on Sat & Sun'],
  [s({ every: 1, unit: 'month', monthDay: 15, anchor: '2027-01-15' }), 'every month on the 15th'],
  [s({ every: 3, unit: 'month', monthDay: 1, anchor: '2027-02-01' }), 'every 3 months on the 1st'],
  [s({ every: 2, unit: 'month', monthDay: 22, anchor: '2027-01-22' }), 'every 2 months on the 22nd'],
  [s({ every: 1, unit: 'month', monthDay: 'last', anchor: '2027-01-31' }), 'every month on the last day'],
  [s({ every: 1, unit: 'month', monthDay: 31, anchor: '2027-02-28' }), 'every month on the 31st'],
  [s({ every: 1, unit: 'year', anchor: '2027-03-12' }), 'every year on 12 Mar'],
  [s({ every: 2, unit: 'year', anchor: '2027-03-12' }), 'every 2 years on 12 Mar'],
  [s({ every: 1, unit: 'year', anchor: '2028-02-29' }), 'every year on 29 Feb'],
  [s({ every: 1, unit: 'day', anchor: a, until: '2027-06-30' }), 'every day until 30 Jun 2027'],
  [s({ every: 1, unit: 'week', weekdays: [1, 2, 3, 4, 5], anchor: a, until: '2028-02-29' }), 'every weekday until 29 Feb 2028'],
  [s({ every: 1, unit: 'year', anchor: '2027-03-12', until: '2030-03-12' }), 'every year on 12 Mar until 12 Mar 2030'],
  [{ mode: 'after-done', every: 1, unit: 'day' }, '1 day after done'],
  [{ mode: 'after-done', every: 14, unit: 'day' }, '14 days after done'],
  [{ mode: 'after-done', every: 2, unit: 'week' }, '2 weeks after done'],
  [{ mode: 'after-done', every: 1, unit: 'month' }, '1 month after done'],
];

describe('describeRepeat', () => {
  it.each(ROWS)('%j', (rule, text) => {
    expect(describeRepeat(rule)).toBe(text);
  });
  it('round-trips through the parser', () => {
    expect(ROWS.length).toBeGreaterThanOrEqual(20);
    for (const [rule, text] of ROWS) {
      const today = rule.mode === 'schedule' ? rule.anchor : a;
      if (rule.mode === 'schedule') expect(firstOccurrence(rule, today)).toBe(today);
      const parsed = parseQuickAdd(`x ${text}`, { today, me: 'A', partner: null, mode: 'todo', weekStartsOn: 1 });
      expect(parsed.title).toBe('x');
      expect(parsed.repeat).toEqual(normalizeRepeat(rule));
      expect(parsed.day).toBe(today);
    }
  });
  it('spells ordinals', () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 23, 24, 30, 31].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '10th', '11th', '12th', '13th', '20th', '21st', '22nd', '23rd', '24th', '30th', '31st',
    ]);
  });
});
