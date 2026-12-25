import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  createDay,
  dayDiff,
  dayKey,
  dayNumber,
  fromDayNumber,
  isDayKey,
  monthKey,
  startOfDay,
  utcMonth,
  weekKeyOf,
  weekdayOf,
} from './day';

const utc = (iso: string): number => Date.parse(iso);

describe('dayKey', () => {
  it('uses the calendar date of the given zone, not UTC', () => {
    const ts = utc('2026-12-25T02:30:00Z');
    expect(dayKey(ts, 'UTC')).toBe('2026-12-25');
    expect(dayKey(ts, 'America/Los_Angeles')).toBe('2026-12-24');
    expect(dayKey(ts, 'Asia/Tokyo')).toBe('2026-12-25');
    expect(dayKey(utc('2026-12-24T16:00:00Z'), 'Pacific/Auckland')).toBe('2026-12-25');
  });

  it('rolls over exactly at local midnight', () => {
    // Berlin is UTC+1 in winter: local midnight is 23:00 UTC the day before.
    expect(dayKey(utc('2026-01-10T22:59:59.999Z'), 'Europe/Berlin')).toBe('2026-01-10');
    expect(dayKey(utc('2026-01-10T23:00:00.000Z'), 'Europe/Berlin')).toBe('2026-01-11');
  });

  it('two partners far apart can be on different days at the same instant', () => {
    const ts = utc('2026-06-01T05:00:00Z');
    expect(dayKey(ts, 'America/Los_Angeles')).toBe('2026-05-31');
    expect(dayKey(ts, 'Australia/Sydney')).toBe('2026-06-01');
  });

  it('handles half-hour and quarter-hour zones', () => {
    expect(dayKey(utc('2026-03-03T18:29:59Z'), 'Asia/Kolkata')).toBe('2026-03-03');
    expect(dayKey(utc('2026-03-03T18:30:00Z'), 'Asia/Kolkata')).toBe('2026-03-04');
    expect(dayKey(utc('2026-03-03T18:14:59Z'), 'Asia/Kathmandu')).toBe('2026-03-03');
    expect(dayKey(utc('2026-03-03T18:15:00Z'), 'Asia/Kathmandu')).toBe('2026-03-04');
  });

  it('falls back to UTC for an unknown zone instead of throwing', () => {
    expect(dayKey(utc('2026-12-25T02:30:00Z'), 'Not/AZone')).toBe('2026-12-25');
  });

  it('gives month keys from the same local date', () => {
    expect(monthKey(utc('2027-01-01T03:00:00Z'), 'America/New_York')).toBe('2026-12');
    expect(monthKey(utc('2027-01-01T03:00:00Z'), 'Europe/Paris')).toBe('2027-01');
  });
});

describe('calendar maths', () => {
  it('round-trips day numbers', () => {
    for (const key of ['1970-01-01', '2024-02-29', '2026-12-31', '2027-01-01', '2100-03-01']) {
      expect(fromDayNumber(dayNumber(key))).toBe(key);
    }
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('1970-01-02')).toBe(1);
  });

  it('diffs across months, years and leap days', () => {
    expect(dayDiff('2026-12-24', '2026-12-25')).toBe(1);
    expect(dayDiff('2026-12-25', '2026-12-24')).toBe(-1);
    expect(dayDiff('2026-12-31', '2027-01-01')).toBe(1);
    expect(dayDiff('2024-02-28', '2024-03-01')).toBe(2);
    expect(dayDiff('2025-02-28', '2025-03-01')).toBe(1);
    expect(dayDiff('2026-01-01', '2027-01-01')).toBe(365);
    expect(dayDiff('2026-05-05', '2026-05-05')).toBe(0);
  });

  it('adds days and months', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-06', -18)).toBe('2024-12');
    expect(addMonths('2026-06', 0)).toBe('2026-06');
  });

  it('validates day keys', () => {
    expect(isDayKey('2026-12-25')).toBe(true);
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-1-5')).toBe(false);
    expect(isDayKey(20261225)).toBe(false);
    expect(isDayKey(null)).toBe(false);
  });
});

describe('ISO weeks', () => {
  it('knows weekdays', () => {
    expect(weekdayOf('2026-12-21')).toBe(0); // Monday
    expect(weekdayOf('2026-12-25')).toBe(4); // Friday
    expect(weekdayOf('2026-12-27')).toBe(6); // Sunday
  });

  it('numbers weeks Monday to Sunday', () => {
    expect(weekKeyOf('2026-12-21')).toBe('2026-W52');
    expect(weekKeyOf('2026-12-27')).toBe('2026-W52');
    expect(weekKeyOf('2026-12-28')).toBe('2026-W53');
  });

  it('assigns days around New Year to the right ISO year', () => {
    expect(weekKeyOf('2027-01-03')).toBe('2026-W53'); // Sunday of the last 2026 week
    expect(weekKeyOf('2027-01-04')).toBe('2027-W01');
    expect(weekKeyOf('2024-12-30')).toBe('2025-W01'); // Monday already in 2025's first week
    expect(weekKeyOf('2021-01-01')).toBe('2020-W53');
    expect(weekKeyOf('2023-01-01')).toBe('2022-W52');
    expect(weekKeyOf('2026-01-01')).toBe('2026-W01');
  });
});

describe('startOfDay', () => {
  it('is local midnight as an instant', () => {
    expect(startOfDay('2026-12-25', 'UTC')).toBe(utc('2026-12-25T00:00:00Z'));
    expect(startOfDay('2026-12-25', 'America/Los_Angeles')).toBe(utc('2026-12-25T08:00:00Z'));
    expect(startOfDay('2026-07-04', 'America/Los_Angeles')).toBe(utc('2026-07-04T07:00:00Z'));
    expect(startOfDay('2026-12-25', 'Asia/Kolkata')).toBe(utc('2026-12-24T18:30:00Z'));
    expect(startOfDay('2026-12-25', 'Pacific/Auckland')).toBe(utc('2026-12-24T11:00:00Z'));
  });

  it('is correct on the days the clocks change', () => {
    // Europe/Berlin: spring forward 2026-03-29, fall back 2026-10-25 (both at 01:00 UTC).
    expect(startOfDay('2026-03-29', 'Europe/Berlin')).toBe(utc('2026-03-28T23:00:00Z'));
    expect(startOfDay('2026-03-30', 'Europe/Berlin')).toBe(utc('2026-03-29T22:00:00Z'));
    expect(startOfDay('2026-10-25', 'Europe/Berlin')).toBe(utc('2026-10-24T22:00:00Z'));
    expect(startOfDay('2026-10-26', 'Europe/Berlin')).toBe(utc('2026-10-25T23:00:00Z'));
  });

  it('finds the first existing instant when a zone skips midnight', () => {
    // America/Santiago moves its clocks forward at local midnight, so that date begins at 01:00.
    const zone = 'America/Santiago';
    for (const key of ['2024-09-08', '2025-09-07', '2026-09-06']) {
      const start = startOfDay(key, zone);
      expect(dayKey(start, zone)).toBe(key);
      expect(dayKey(start - 1, zone)).toBe(addDays(key, -1));
    }
  });

  it('always returns the boundary between two local days', () => {
    const zones = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Chatham'];
    for (const zone of zones) {
      for (let n = dayNumber('2026-01-01'); n < dayNumber('2027-01-01'); n += 5) {
        const key = fromDayNumber(n);
        const start = startOfDay(key, zone);
        expect(dayKey(start, zone)).toBe(key);
        expect(dayKey(start - 1, zone)).toBe(addDays(key, -1));
      }
    }
  });
});

describe('createDay', () => {
  it('reads the injected clock and zone', () => {
    let t = utc('2026-12-25T07:59:59Z');
    const la = createDay({ now: () => t, zone: 'America/Los_Angeles' });
    expect(la.today()).toBe('2026-12-24');
    expect(la.msUntilTomorrow()).toBe(1000);
    t += 1000;
    expect(la.today()).toBe('2026-12-25');
    expect(la.zone()).toBe('America/Los_Angeles');
  });

  it('follows a zone that changes while travelling', () => {
    let zone = 'Europe/Lisbon';
    const d = createDay({ now: () => utc('2026-08-01T23:30:00Z'), zone: () => zone });
    expect(d.today()).toBe('2026-08-02');
    zone = 'America/Denver';
    expect(d.today()).toBe('2026-08-01');
  });

  it('accepts day keys or timestamps everywhere', () => {
    const d = createDay({ now: () => utc('2026-12-25T12:00:00Z'), zone: 'UTC' });
    expect(d.key(utc('2026-01-02T00:00:00Z'))).toBe('2026-01-02');
    expect(d.diff('2026-12-20', '2026-12-25')).toBe(5);
    expect(d.diff(utc('2026-12-24T23:59:00Z'), utc('2026-12-25T00:01:00Z'))).toBe(1);
    expect(d.diff(utc('2026-12-25T00:01:00Z'), '2026-12-25')).toBe(0);
    expect(d.weekKey()).toBe('2026-W52');
    expect(d.weekKey('2027-01-04')).toBe('2027-W01');
    expect(d.monthKey()).toBe('2026-12');
    expect(d.startOf()).toBe(utc('2026-12-25T00:00:00Z'));
    expect(d.endOf()).toBe(utc('2026-12-26T00:00:00Z'));
    expect(d.startOf('2026-12-01')).toBe(utc('2026-12-01T00:00:00Z'));
    expect(d.add('2026-12-25', 7)).toBe('2027-01-01');
  });
});

describe('utcMonth', () => {
  it('is the same on both phones, whatever their zones', () => {
    expect(utcMonth(utc('2026-12-31T23:59:59.999Z'))).toBe('2026-12');
    expect(utcMonth(utc('2027-01-01T00:00:00Z'))).toBe('2027-01');
  });
});
