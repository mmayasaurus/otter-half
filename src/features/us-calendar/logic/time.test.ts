import { describe, expect, it } from 'vitest';
import {
  addClock, apartLine, clockText, dayText, dayWord, defaultStart, instantsOf, rangeText, relativeTag, rowTime, shortWhen, shownUntil, tzOffsetMs,
  wallAt, whenText, zonedToInstant,
} from './time';
import { occ } from './testkit';

const at = (iso: string): number => Date.parse(iso);

describe('zonedToInstant', () => {
  it('handles fixed offsets, and zones east and west of UTC', () => {
    expect(zonedToInstant('2026-06-14', '19:00', 'UTC')).toBe(at('2026-06-14T19:00Z'));
    expect(zonedToInstant('2026-06-14', '19:00', 'Asia/Tokyo')).toBe(at('2026-06-14T10:00Z'));
    expect(zonedToInstant('2026-06-14', '19:00', 'America/New_York')).toBe(at('2026-06-14T23:00Z'));
    expect(zonedToInstant('2026-06-14', '19:00', 'Asia/Kolkata')).toBe(at('2026-06-14T13:30Z'));
  });
  it('resolves midnight on the right date', () => {
    expect(zonedToInstant('2026-01-01', '00:00', 'Pacific/Auckland')).toBe(at('2025-12-31T11:00Z'));
    expect(zonedToInstant('2026-01-01', '00:00', 'America/Los_Angeles')).toBe(at('2026-01-01T08:00Z'));
  });
  it('moves a skipped time to the later instant', () => {
    const t = zonedToInstant('2026-03-29', '02:30', 'Europe/Berlin');
    expect(t).toBe(at('2026-03-29T01:30Z'));
    expect(wallAt(t, 'Europe/Berlin').clock).toBe('03:30');
    expect(zonedToInstant('2026-03-08', '02:30', 'America/New_York')).toBe(at('2026-03-08T07:30Z'));
  });
  it('takes the first of a repeated time', () => {
    expect(zonedToInstant('2026-10-25', '02:30', 'Europe/Berlin')).toBe(at('2026-10-25T00:30Z'));
    expect(zonedToInstant('2026-11-01', '01:30', 'America/New_York')).toBe(at('2026-11-01T05:30Z'));
  });
  it('round-trips through the zone on ordinary and transition days', () => {
    for (const tz of ['Europe/Berlin', 'America/New_York', 'Australia/Lord_Howe', 'Asia/Kathmandu']) {
      for (const day of ['2026-01-15', '2026-03-29', '2026-07-01', '2026-10-25']) {
        for (const clock of ['00:05', '09:00', '13:45', '23:55']) {
          expect(wallAt(zonedToInstant(day, clock, tz), tz)).toEqual({ day, clock });
        }
      }
    }
  });
  it('reads an unknown zone as UTC', () => {
    expect(tzOffsetMs(at('2026-06-14T10:00Z'), 'Nowhere/Atoll')).toBe(0);
  });
});

describe('instantsOf', () => {
  it('gives a plan without an end one hour', () => {
    const o = occ('a', { day: '2026-06-14', start: '19:00', tz: 'UTC' });
    expect(instantsOf(o, 'Asia/Tokyo')).toEqual({ startAt: at('2026-06-14T19:00Z'), endAt: at('2026-06-14T20:00Z') });
  });
  it('honours an end on another day, and an open end over several days', () => {
    expect(instantsOf(occ('a', { day: '2026-06-14', endDay: '2026-06-15', start: '22:00', end: '01:00', tz: 'UTC' }), 'UTC').endAt).toBe(at('2026-06-15T01:00Z'));
    expect(instantsOf(occ('a', { day: '2026-06-14', endDay: '2026-06-15', start: '22:00', tz: 'UTC' }), 'UTC').endAt).toBe(at('2026-06-16T00:00Z'));
  });
  it('puts all-day plans on the viewer’s own dates', () => {
    expect(instantsOf(occ('a', { day: '2026-06-14' }), 'Asia/Tokyo')).toEqual({ startAt: at('2026-06-13T15:00Z'), endAt: at('2026-06-14T15:00Z') });
  });
});

describe('words', () => {
  it('writes clocks and ranges', () => {
    expect([clockText('19:00', true), clockText('19:30', true), clockText('00:00', true), clockText('12:05', true), clockText('19:00', false)])
      .toEqual(['7 pm', '7:30 pm', '12 am', '12:05 pm', '19:00']);
    expect(rangeText('19:00', '22:00', true)).toBe('7 to 10 pm');
    expect(rangeText('11:00', '13:00', true)).toBe('11 am to 1 pm');
    expect(rangeText('19:00', '22:00', false)).toBe('19:00 to 22:00');
  });
  it('writes days, with the year only when it differs', () => {
    expect(dayText('2026-06-13', '2026-01-01')).toBe('Sat 13 June');
    expect(dayText('2027-06-13', '2026-01-01')).toBe('Sun 13 June 2027');
    expect(dayWord('2026-06-14', '2026-06-13')).toBe('Tomorrow');
  });
  it('writes the When line', () => {
    const today = '2026-06-01';
    expect(whenText(occ('a', { day: '2026-06-13', start: '19:00', end: '22:00' }), today, true)).toBe('Sat 13 June · 7 to 10 pm');
    expect(whenText(occ('a', { day: '2026-06-13' }), today, true)).toBe('Sat 13 June · all day');
    expect(whenText(occ('a', { day: '2026-06-12', endDay: '2026-06-14' }), today, true)).toBe('Fri 12 to Sun 14 June');
    expect(whenText(occ('a', { day: '2026-06-30', endDay: '2026-07-02' }), today, true)).toBe('Tue 30 June to Thu 2 July');
    expect(shortWhen(occ('a', { day: '2026-06-13', start: '19:00' }), today, true)).toBe('Sat 13 June, 7 pm');
  });
  it('writes the time column', () => {
    expect(rowTime(occ('a', { day: '2026-06-12', endDay: '2026-06-16' }), '2026-06-13', true)).toBe('day 2 of 5');
    expect(rowTime(occ('a', { day: '2026-06-12' }), '2026-06-12', true)).toBe('all day');
  });
  it('picks sensible defaults and caps added time', () => {
    expect(defaultStart('2026-06-13', '2026-06-13', '15:20')).toBe('16:00');
    expect(defaultStart('2026-06-13', '2026-06-13', '23:20')).toBe('22:00');
    expect(defaultStart('2026-06-14', '2026-06-13', '15:20')).toBe('19:00');
    expect(addClock('23:00', 120)).toBe('23:55');
  });
  it('tags how soon a plan starts', () => {
    expect([0, 25, 180, 1440, 4320].map((m) => relativeTag(m * 60_000, 0))).toEqual(['now', 'in 25 min', 'in 3 h', 'in a day', 'in 3 days']);
  });
});

describe('apartLine', () => {
  const ctx = { apartMode: true, myTz: 'America/New_York', deviceTz: 'America/New_York', partner: { name: 'Ben', tz: 'Europe/Berlin' } };
  const dinner = occ('a', { day: '2026-06-13', start: '19:00', tz: 'America/New_York' });
  it('names both clocks and the day change', () => {
    expect(apartLine(dinner, ctx, true)).toBe('7 pm for you · 1 am for Ben (next day)');
    expect(apartLine({ ...dinner, start: '08:00' }, { ...ctx, partner: { name: 'Ben', tz: 'Pacific/Honolulu' } }, true)).toBe('8 am for you · 2 am for Ben');
  });
  it('is silent for all-day plans, equal zones and apart mode off', () => {
    expect(apartLine(occ('a', { day: '2026-06-13' }), ctx, true)).toBeNull();
    expect(apartLine(dinner, { ...ctx, partner: { name: 'Ben', tz: 'America/Toronto' } }, true)).toBeNull();
    expect(apartLine(dinner, { ...ctx, apartMode: false }, true)).toBeNull();
  });
  it('speaks up when this phone is away from the plan’s zone', () => {
    expect(apartLine(dinner, { ...ctx, apartMode: false, deviceTz: 'Europe/Berlin', partner: null }, true)).toBe('1 am for you (next day)');
  });
});

describe('an evening that runs late', () => {
  const late = occ('a', { day: '2026-06-12', endDay: '2026-06-13', start: '23:00', end: '01:00', tz: 'UTC' });
  it('belongs to its evening', () => {
    expect(shownUntil(late)).toBe('2026-06-12');
    expect(rowTime(late, '2026-06-12', true)).toBe('11 pm');
    expect(whenText(late, '2026-06-01', true)).toBe('Fri 12 June · 11 pm to 1 am');
  });
  it('is a two-day plan when it really is one', () => {
    expect(shownUntil({ ...late, end: '09:00' })).toBe('2026-06-13');
    expect(shownUntil({ ...late, endDay: '2026-06-14' })).toBe('2026-06-14');
    expect(shownUntil({ ...late, start: '00:30' })).toBe('2026-06-13');
    expect(shownUntil({ ...late, allDay: true })).toBe('2026-06-13');
  });
});
