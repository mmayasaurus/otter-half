import { describe, expect, it } from 'vitest';
import {
  daysTogether, daysTogetherLabel, milestones, milestonesToNotice, nextMilestone, nextOccurrence, sortKeyDates,
  togetherSinceDate,
} from './dateRules';
import type { KeyDate } from './types';

const leapling = { day: '2020-02-29', yearly: true };

describe('nextOccurrence', () => {
  it('passes the 29 February table', () => {
    expect(nextOccurrence(leapling, '2026-12-25')).toEqual({ day: '2027-02-28', inDays: 65, turning: 7 });
    expect(nextOccurrence(leapling, '2027-02-28')).toEqual({ day: '2027-02-28', inDays: 0, turning: 7 });
    expect(nextOccurrence(leapling, '2027-03-01')).toEqual({ day: '2028-02-29', inDays: 365, turning: 8 });
    expect(nextOccurrence(leapling, '2028-02-28')).toEqual({ day: '2028-02-29', inDays: 1, turning: 8 });
  });

  it('returns a negative inDays for a past one-off date', () => {
    expect(nextOccurrence({ day: '2026-12-20', yearly: false }, '2026-12-25')).toEqual({ day: '2026-12-20', inDays: -5 });
    expect(nextOccurrence({ day: '2027-01-04', yearly: false }, '2026-12-25')).toEqual({ day: '2027-01-04', inDays: 10 });
  });

  it('uses the date itself while the first occurrence is still to come', () => {
    expect(nextOccurrence({ day: '2028-06-01', yearly: true }, '2026-12-25')).toEqual({ day: '2028-06-01', inDays: 524 });
  });

  it('counts the year being turned, unless the year is unknown', () => {
    expect(nextOccurrence({ day: '1994-12-25', yearly: true }, '2026-12-25')).toEqual({ day: '2026-12-25', inDays: 0, turning: 32 });
    expect(nextOccurrence({ day: '1994-12-24', yearly: true }, '2026-12-25')).toEqual({ day: '2027-12-24', inDays: 364, turning: 33 });
    expect(nextOccurrence({ day: '2000-07-04', yearly: true, noYear: true }, '2026-12-25')).toEqual({ day: '2027-07-04', inDays: 191 });
    // the day it is first set: nothing is being "turned" yet
    expect(nextOccurrence({ day: '2026-12-25', yearly: true }, '2026-12-25')).toEqual({ day: '2026-12-25', inDays: 0 });
  });
});

describe('daysTogether', () => {
  it('counts whole calendar days and ignores daylight saving', () => {
    expect(daysTogether('2025-03-08', '2025-03-10')).toBe(2);
    expect(daysTogether('2025-10-25', '2025-10-27')).toBe(2);
    expect(daysTogether('2024-02-29', '2025-03-01')).toBe(366);
    expect(daysTogether('2026-12-25', '2026-12-25')).toBe(0);
    expect(daysTogether('2030-01-01', '2026-12-25')).toBe(0);
    expect(daysTogether('garbage', '2026-12-25')).toBe(0);
  });

  it('words the count', () => {
    expect(daysTogetherLabel(0)).toBe('Day one');
    expect(daysTogetherLabel(1)).toBe('1 day together');
    expect(daysTogetherLabel(1234)).toBe('1,234 days together');
  });
});

describe('milestones', () => {
  const find = (since: string, id: string) => milestones(since, '0000-01-01', '9999-12-31').find((m) => m.id === id);

  it('reproduces the vectors for a leap-day start', () => {
    const since = '2024-02-29';
    expect(find(since, 'days-100')?.day).toBe('2024-06-08');
    expect(find(since, 'days-1000')?.day).toBe('2026-11-25');
    expect(find(since, 'months-1')?.day).toBe('2024-03-29');
    expect(find(since, 'months-6')?.day).toBe('2024-08-29');
    expect(find(since, 'years-1')?.day).toBe('2025-02-28');
    expect(find(since, 'years-4')?.day).toBe('2028-02-29');
  });

  it('reproduces the vectors for a start on the 31st', () => {
    const since = '2023-08-31';
    expect(find(since, 'months-1')?.day).toBe('2023-09-30');
    expect(find(since, 'months-6')?.day).toBe('2024-02-29');
    expect(find(since, 'fun-10k-hours')?.day).toBe('2024-10-20');
    expect(find(since, 'fun-million-minutes')?.day).toBe('2025-07-25');
    expect(find(since, 'fun-100m-seconds')?.day).toBe('2026-10-31');
    // months always count from the start, never chained: 30 Sep + 2 months would be 30 Nov either way,
    // but 18 months from the 31st lands on 28 Feb, not on a drifted 30th
    expect(find(since, 'months-3')?.day).toBe('2023-11-30');
    expect(find(since, 'months-18')?.day).toBe('2025-02-28');
    expect(find(since, 'months-30')?.day).toBe('2026-02-28');
  });

  it('labels every kind', () => {
    const since = '2020-01-01';
    expect(find(since, 'days-1000')?.label).toBe('1,000 days together');
    expect(find(since, 'days-30000')?.label).toBe('30,000 days together');
    expect(find(since, 'months-1')?.label).toBe('1 month together');
    expect(find(since, 'months-3')?.label).toBe('3 months together');
    expect(find(since, 'months-6')?.label).toBe('Half a year together');
    expect(find(since, 'months-9')?.label).toBe('9 months together');
    expect(find(since, 'months-18')?.label).toBe('A year and a half together');
    expect(find(since, 'months-30')?.label).toBe('2½ years together');
    expect(find(since, 'months-954')?.label).toBe('79½ years together');
    expect(find(since, 'years-1')?.label).toBe('1 year together');
    expect(find(since, 'years-80')?.label).toBe('80 years together');
    expect(find(since, 'fun-pi')?.label).toBe('3.14 hundred days');
  });

  it('has the documented series and nothing else', () => {
    const all = milestones('2020-01-01', '0000-01-01', '9999-12-31');
    const ids = (kind: string) => all.filter((m) => m.kind === kind).map((m) => m.id);
    expect(ids('days')).toHaveLength(10 + 8 + 25);
    expect(ids('days')).toContain('days-1500');
    expect(ids('days')).toContain('days-6000');
    expect(ids('days')).not.toContain('days-1100');
    expect(ids('days')).not.toContain('days-5500');
    expect(ids('months')).toHaveLength(4 + 79);
    expect(ids('months')).not.toContain('months-12');
    expect(ids('years')).toHaveLength(80);
    expect(ids('fun')).toHaveLength(14);
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
  });

  it('sorts by day, then years, months, days, fun, and respects the bounds', () => {
    const since = '2024-01-01';
    const year = milestones(since, '2024-01-02', '2025-01-01');
    for (let i = 1; i < year.length; i++) expect(year[i - 1].day <= year[i].day).toBe(true);
    expect(year[0].id).toBe('months-1');
    expect(year.at(-1)?.id).toBe('years-1');
    expect(year.every((m) => m.day >= '2024-01-02' && m.day <= '2025-01-01')).toBe(true);
    expect(milestones(since, '2024-04-10', '2024-04-10').map((m) => m.id)).toEqual(['days-100']);
    expect(milestones(since, '2024-04-11', '2024-04-19')).toEqual([]);
    expect(milestones(since, '2023-01-01', '2023-12-31')).toEqual([]);
    // inclusive on both ends
    expect(milestones(since, '2024-02-01', '2024-04-01').map((m) => m.id)).toEqual(['months-1', 'months-3']);
    // a same-day tie: 1,001 nights and nothing else; craft a tie with days and years instead
    const tie = milestones('2023-01-01', '2023-01-01', '2030-01-01').filter((m) => m.day === '2025-09-27');
    expect(tie.map((m) => m.id)).toEqual(['days-1000']);
    expect(milestones('invalid', '0000-01-01', '9999-12-31')).toEqual([]);
  });

  it('orders a same-day tie by kind priority', () => {
    // 365 days is not a milestone, so build a tie from months and fun: 1 Mar + 111 days = 20 Jun; no.
    // Year 1 and "A dozen dozen" never tie either, so check the comparator through the notice list below
    // and through a known natural tie: since 2023-04-10, months-9 (2024-01-10) vs none. Use an exhaustive scan.
    let found = false;
    for (let d = 1; d <= 28 && !found; d++) {
      for (let m = 1; m <= 12 && !found; m++) {
        const since = `2023-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const all = milestones(since, '0000-01-01', '9999-12-31');
        for (let i = 1; i < all.length; i++) {
          if (all[i].day === all[i - 1].day) {
            const order = ['years', 'months', 'days', 'fun'];
            expect(order.indexOf(all[i - 1].kind)).toBeLessThan(order.indexOf(all[i].kind));
            found = true;
          }
        }
      }
    }
    expect(found).toBe(true);
  });

  it('finds the next milestone on or after today', () => {
    expect(nextMilestone('2024-02-29', '2024-02-29')?.id).toBe('months-1');
    expect(nextMilestone('2024-02-29', '2024-06-08')?.id).toBe('days-100');
    expect(nextMilestone('2024-02-29', '2024-06-09')?.id).toBe('fun-all-ones');
    expect(nextMilestone('1900-01-01', '2026-12-25')).toBeNull();
    expect(nextMilestone('nope', '2026-12-25')).toBeNull();
  });

  it('notices the last seven days and lets one milestone per day fire', () => {
    const since = '2024-02-29';
    expect(milestonesToNotice(since, '2024-06-08').map((m) => m.id)).toEqual(['days-100']);
    expect(milestonesToNotice(since, '2024-06-14').map((m) => m.id)).toEqual(['days-100']);
    expect(milestonesToNotice(since, '2024-06-15')).toEqual([]);
    expect(milestonesToNotice(since, '2024-06-07')).toEqual([]);
    // setting a start years back rewards only the last week, not the whole past
    expect(milestonesToNotice('2015-05-05', '2026-12-25').length).toBeLessThanOrEqual(2);
    expect(milestonesToNotice(since, '2024-06-08')[0].fires).toBe(true);
  });
});

describe('key date helpers', () => {
  const mk = (id: string, day: string, yearly: boolean): KeyDate => ({ id, kind: 'custom', title: id, day, yearly, who: 'both', createdBy: 'a' });

  it('sorts by next occurrence, past one-offs last', () => {
    const today = '2026-12-25';
    const sorted = sortKeyDates([
      mk('past-one-off', '2026-12-01', false), mk('older-one-off', '2025-01-01', false), mk('new-year', '2020-01-01', true),
      mk('today', '2019-12-25', true), mk('trip', '2027-03-01', false),
    ], today);
    expect(sorted.map((d) => d.id)).toEqual(['today', 'new-year', 'trip', 'past-one-off', 'older-one-off']);
  });

  it('synthesizes the together-since entry', () => {
    expect(togetherSinceDate('2021-05-01')).toMatchObject({
      id: 'together-since', fixed: 'together-since', kind: 'anniversary', title: 'Together since', day: '2021-05-01',
      yearly: true, who: 'both', emoji: '🦦',
    });
  });
});
