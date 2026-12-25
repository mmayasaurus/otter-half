import { describe, expect, it } from 'vitest';
import { addDays, addMonths, weekdayOf } from './days';
import {
  completeRepeat, cycleKey, firstOccurrence, freshness, freshnessBand, intervalDaysOf, nextOccurrence, normalizeRepeat,
  occurrencesBetween, skipRepeat,
} from './repeat';
import type { AfterDoneRule, RepeatRule, ScheduleRule } from './types';

const s = (r: Omit<ScheduleRule, 'mode'>): ScheduleRule => ({ mode: 'schedule', ...r });
const after = (every: number, unit: AfterDoneRule['unit']): AfterDoneRule => ({ mode: 'after-done', every, unit });
const thursdays = s({ every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-14' });

/** Small seeded generator: the same cases on every run. */
function seeded(seed: number): (max: number) => number {
  let a = seed;
  return (max) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
  };
}

describe('the schedule grid', () => {
  const rows: [string, ScheduleRule, string[]][] = [
    ['weekly', thursdays, ['2027-01-14', '2027-01-21', '2027-01-28']],
    ['weeks count from the anchor', s({ every: 2, unit: 'week', weekdays: [1, 4], anchor: '2027-01-14' }),
      ['2027-01-14', '2027-01-18', '2027-01-28', '2027-02-01', '2027-02-11', '2027-02-15']],
    ['the 31st', s({ every: 1, unit: 'month', monthDay: 31, anchor: '2027-01-31' }),
      ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30']],
    ['the 31st in a leap year', s({ every: 1, unit: 'month', monthDay: 31, anchor: '2028-01-31' }),
      ['2028-01-31', '2028-02-29', '2028-03-31']],
    ['last day', s({ every: 1, unit: 'month', monthDay: 'last', anchor: '2027-01-13' }),
      ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']],
    ['quarterly on the 15th', s({ every: 3, unit: 'month', monthDay: 15, anchor: '2027-01-20' }),
      ['2027-04-15', '2027-07-15', '2027-10-15']],
    ['29 February', s({ every: 1, unit: 'year', anchor: '2028-02-29' }),
      ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']],
    ['every 3 days', s({ every: 3, unit: 'day', anchor: '2027-01-13' }), ['2027-01-13', '2027-01-16', '2027-01-19', '2027-01-22']],
  ];
  it.each(rows)('%s', (_name, rule, want) => {
    expect(occurrencesBetween(rule, '2020-01-01', '2099-12-31', want.length)).toEqual(want);
    expect(firstOccurrence(rule, rule.anchor)).toBe(want[0]);
    for (let i = 1; i < want.length; i++) expect(nextOccurrence(rule, want[i - 1])).toBe(want[i]);
  });

  it('respects until, inclusive', () => {
    expect(nextOccurrence({ ...thursdays, until: '2027-01-21' }, '2027-01-14')).toBe('2027-01-21');
    expect(nextOccurrence({ ...thursdays, until: '2027-01-20' }, '2027-01-14')).toBeNull();
    expect(firstOccurrence({ ...thursdays, until: '2027-01-13' }, '2027-01-01')).toBeNull();
    expect(occurrencesBetween({ ...thursdays, until: '2027-01-21' }, '2027-01-01', '2027-12-31')).toEqual(['2027-01-14', '2027-01-21']);
  });

  it('bounds occurrencesBetween', () => {
    const daily = s({ every: 1, unit: 'day', anchor: '2027-01-01' });
    expect(occurrencesBetween(daily, '2027-01-05', '2027-01-04')).toEqual([]);
    expect(occurrencesBetween(daily, '2027-01-05', '2027-01-05')).toEqual(['2027-01-05']);
    expect(occurrencesBetween(daily, '2027-01-01', '2030-01-01')).toHaveLength(400);
    expect(occurrencesBetween(after(3, 'day'), '2027-01-01', '2027-02-01')).toEqual([]);
  });

  it('agrees with a day-by-day reading of the definition', () => {
    const pick = seeded(7);
    for (let n = 0; n < 60; n++) {
      const anchor = addDays('2027-01-01', pick(400));
      const every = 1 + pick(4);
      const weekdays = [...new Set([pick(7), pick(7)])];
      const want: string[] = [];
      for (let i = 0; i < 120; i++) {
        const d = addDays(anchor, i);
        if (weekdays.includes(weekdayOf(d)) && Math.floor(i / 7) % every === 0) want.push(d);
      }
      expect(occurrencesBetween(s({ every, unit: 'week', weekdays, anchor }), anchor, addDays(anchor, 119))).toEqual(want);
    }
  });
});

describe('normalizeRepeat', () => {
  it('is canonical', () => {
    expect(normalizeRepeat(s({ every: 1, unit: 'week', weekdays: [5, 1, 5], anchor: '2027-01-15', monthDay: 3 })))
      .toEqual({ mode: 'schedule', every: 1, unit: 'week', weekdays: [1, 5], anchor: '2027-01-15' });
    expect(normalizeRepeat(s({ every: 1, unit: 'week', anchor: '2027-01-14' }))).toEqual(thursdays);
    expect(normalizeRepeat(s({ every: 1, unit: 'week', weekdays: [0, 1, 2, 3, 4, 5, 6], anchor: '2027-01-14', until: '2027-02-01' })))
      .toEqual({ mode: 'schedule', every: 1, unit: 'day', anchor: '2027-01-14', until: '2027-02-01' });
    expect(normalizeRepeat(s({ every: 1, unit: 'month', anchor: '2027-01-14' }))).toMatchObject({ monthDay: 14 });
    expect(normalizeRepeat({ ...after(2, 'week'), anchor: '2027-01-01' } as RepeatRule)).toEqual(after(2, 'week'));
  });
  it('does not touch its input and rejects nonsense', () => {
    const weekdays = [5, 1];
    normalizeRepeat(s({ every: 1, unit: 'week', weekdays, anchor: '2027-01-15' }));
    expect(weekdays).toEqual([5, 1]);
    for (const bad of [
      s({ every: 0, unit: 'day', anchor: '2027-01-01' }), s({ every: 1000, unit: 'day', anchor: '2027-01-01' }),
      s({ every: 1.5, unit: 'day', anchor: '2027-01-01' }), s({ every: 1, unit: 'week', weekdays: [7], anchor: '2027-01-01' }),
      s({ every: 1, unit: 'month', monthDay: 32, anchor: '2027-01-01' }), s({ every: 1, unit: 'day', anchor: '2027-02-30' }),
      s({ every: 1, unit: 'day', anchor: '2027-01-01', until: 'soon' }), after(0, 'day'),
    ]) expect(() => normalizeRepeat(bad)).toThrow(RangeError);
  });
});

describe('completing and skipping', () => {
  it('keeps the grid for schedule rules', () => {
    const go = (doneDay: string) => completeRepeat(thursdays, '2027-01-14', doneDay);
    expect(go('2027-01-12')).toEqual({ cycle: 's20270114', next: '2027-01-21' }); // early
    expect(go('2027-01-14').next).toBe('2027-01-21'); // on time
    expect(go('2027-01-21').next).toBe('2027-01-28'); // late, on a grid day
    expect(go('2027-01-23').next).toBe('2027-01-28'); // late
    expect(go('2027-06-01').next).toBe('2027-06-03'); // very late: one jump, no pile
    expect(completeRepeat({ ...thursdays, until: '2027-01-20' }, '2027-01-14', '2027-01-14').next).toBeNull();
  });
  it('counts from the completion for after-done rules', () => {
    expect(completeRepeat(after(14, 'day'), '2027-01-14', '2027-01-10')).toEqual({ cycle: 'd20270114', next: '2027-01-24' });
    expect(completeRepeat(after(14, 'day'), '2027-01-14', '2027-02-01').next).toBe('2027-02-15');
    expect(completeRepeat(after(1, 'month'), '2027-01-14', '2027-01-31').next).toBe('2027-02-28');
    expect(nextOccurrence(after(2, 'week'), '2027-03-01', '2027-01-01')).toBe('2027-01-15'); // the single overdue one
    expect(nextOccurrence(after(2, 'week'), '2027-03-01')).toBe('2027-03-01');
    expect(firstOccurrence(after(2, 'week'), '2027-03-01')).toBe('2027-03-01');
  });
  it('skips', () => {
    expect(skipRepeat(thursdays, '2027-01-14', '2027-01-12')).toBe('2027-01-21');
    expect(skipRepeat(thursdays, '2027-01-14', '2027-02-02')).toBe('2027-02-04');
    expect(skipRepeat(after(3, 'day'), '2027-01-14', '2027-01-20')).toBe('2027-01-23');
  });
  it('never leaves a second overdue occurrence (1 000 seeded cases)', () => {
    const pick = seeded(20270113);
    const units = ['day', 'week', 'month', 'year'] as const;
    for (let i = 0; i < 1000; i++) {
      const anchor = addDays('2027-01-01', pick(1500));
      const unit = units[pick(4)];
      const every = 1 + pick(6);
      const rule: RepeatRule = pick(4) === 0
        ? after(every, unit === 'year' ? 'month' : unit)
        : s({
            every, unit, anchor,
            ...(unit === 'week' && pick(2) ? { weekdays: [pick(7), pick(7), pick(7)] } : {}),
            ...(unit === 'month' && pick(2) ? { monthDay: pick(5) === 0 ? 'last' as const : 1 + pick(31) } : {}),
            ...(pick(4) === 0 ? { until: addDays(anchor, pick(400)) } : {}),
          });
      const due = firstOccurrence(rule, addDays(anchor, pick(300))) ?? anchor;
      const doneDay = addDays(due, pick(200) - 40);
      const { cycle, next } = completeRepeat(rule, due, doneDay);
      expect(cycle).toMatch(/^[sd]\d{8}$/);
      if (next === null) continue;
      expect(next > doneDay).toBe(true);
      if (rule.mode === 'schedule') {
        expect(next > due).toBe(true);
        expect(occurrencesBetween(rule, next, next)).toEqual([next]);
      }
    }
  });
});

describe('cycleKey', () => {
  it('names the occurrence, forgiving a due day off the grid', () => {
    expect(cycleKey(thursdays, '2027-01-14')).toBe('s20270114');
    expect(cycleKey(thursdays, '2027-01-16')).toBe('s20270114');
    expect(cycleKey(thursdays, '2026-12-01')).toBe('s20270114');
    expect(cycleKey(after(3, 'day'), '2027-01-16')).toBe('d20270116');
    expect(cycleKey(s({ every: 1, unit: 'month', monthDay: 31, anchor: '2027-01-31' }), '2027-03-30')).toBe('s20270228');
    expect(cycleKey(s({ every: 2, unit: 'week', weekdays: [1, 4], anchor: '2027-01-14' }), '2027-01-27')).toBe('s20270118');
    expect(cycleKey(s({ every: 1, unit: 'year', anchor: '2028-02-29' }), '2030-02-27')).toBe('s20290228');
  });
  it('gives every grid day its own key', () => {
    for (const rule of [thursdays, s({ every: 3, unit: 'month', monthDay: 'last', anchor: '2027-01-13' }), s({ every: 5, unit: 'day', anchor: '2027-01-13' })]) {
      for (const d of occurrencesBetween(rule, '2027-01-01', '2029-01-01', 60)) expect(cycleKey(rule, d)).toBe(`s${d.replaceAll('-', '')}`);
    }
  });
});

describe('freshness', () => {
  it('reads as a fraction of the interval', () => {
    expect(freshness(null, 14, '2027-01-13')).toBe(1);
    expect(freshness('2027-01-03', 14, '2027-01-13')).toBeCloseTo(10 / 14);
    expect(freshness('2026-12-23', 14, '2027-01-13')).toBe(1.5);
    expect(freshness('2026-12-23', 14, '2027-01-13', 7)).toBe(1);
    expect(freshness('2027-02-01', 14, '2027-01-13')).toBe(0);
    expect(() => freshness(null, 0, '2027-01-13')).toThrow(RangeError);
  });
  it('has four kind bands', () => {
    expect([0, 0.59, 0.6, 0.99, 1, 1.49, 1.5, 9].map(freshnessBand))
      .toEqual(['fresh', 'fresh', 'fading', 'fading', 'ready', 'ready', 'calling', 'calling']);
  });
  it('knows rough interval lengths', () => {
    expect(intervalDaysOf(after(2, 'week'))).toBe(14);
    expect(intervalDaysOf(after(1, 'month'))).toBe(30);
    expect(intervalDaysOf(s({ every: 2, unit: 'year', anchor: '2027-01-01' }))).toBe(730);
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
  });
});
