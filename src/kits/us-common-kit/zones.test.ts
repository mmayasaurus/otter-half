import { describe, expect, it } from 'vitest';
import {
  bothTimes, clockText, deviceZone, inWindow, isQuietAt, isValidZone, localMinutes, minutesUntil, parseHm, quietEnd,
  quietWindow, skyPhase, zoneChoices, zoneCity, zoneClock, zoneOffsetMinutes,
} from './zones';

const XMAS_19_UTC = Date.UTC(2026, 11, 25, 19, 0);

describe('zoneClock', () => {
  it('matches the Auckland and Lisbon vectors', () => {
    expect(zoneClock(XMAS_19_UTC, 'Pacific/Auckland')).toEqual({ day: '2026-12-26', hour: 8, minute: 0, weekday: 6 });
    expect(zoneClock(XMAS_19_UTC, 'Europe/Lisbon')).toEqual({ day: '2026-12-25', hour: 19, minute: 0, weekday: 5 });
  });

  it('reads midnight as hour 0 and handles half-hour zones', () => {
    expect(zoneClock(Date.UTC(2026, 0, 1, 0, 0), 'UTC')).toMatchObject({ day: '2026-01-01', hour: 0, minute: 0 });
    expect(zoneClock(Date.UTC(2026, 0, 1, 0, 0), 'Asia/Kolkata')).toMatchObject({ day: '2026-01-01', hour: 5, minute: 30 });
    expect(zoneClock(Date.UTC(2026, 0, 1, 2, 0), 'America/Los_Angeles')).toMatchObject({ day: '2025-12-31', hour: 18 });
  });

  it('falls back to the device zone for an invalid zone', () => {
    expect(zoneClock(XMAS_19_UTC, 'Atlantis/Kelp_Forest')).toEqual(zoneClock(XMAS_19_UTC, deviceZone()));
    expect(zoneClock(XMAS_19_UTC, '')).toEqual(zoneClock(XMAS_19_UTC, deviceZone()));
    expect(isValidZone('Europe/Lisbon')).toBe(true);
    expect(isValidZone('Atlantis/Kelp_Forest')).toBe(false);
    expect(isValidZone(undefined)).toBe(false);
  });

  it('computes UTC offsets including daylight saving', () => {
    expect(zoneOffsetMinutes(XMAS_19_UTC, 'Europe/Lisbon')).toBe(0);
    expect(zoneOffsetMinutes(XMAS_19_UTC, 'Pacific/Auckland')).toBe(13 * 60);
    expect(zoneOffsetMinutes(Date.UTC(2026, 6, 1, 12, 0), 'Europe/Lisbon')).toBe(60);
    expect(zoneOffsetMinutes(Date.UTC(2026, 6, 1, 12, 0, 30), 'Asia/Kolkata')).toBe(330);
    expect(zoneOffsetMinutes(XMAS_19_UTC, 'America/New_York')).toBe(-300);
  });
});

describe('skyPhase', () => {
  it('switches at the fixed clock boundaries', () => {
    expect([4, 5, 7, 8, 16, 17, 20, 21, 23, 0].map(skyPhase)).toEqual([
      'night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night', 'night',
    ]);
    expect(skyPhase(24)).toBe('night');
    expect(skyPhase(12.5)).toBe('day');
  });
});

describe('quiet hours', () => {
  it('parses HH:mm', () => {
    expect(parseHm('21:30')).toBe(1290);
    expect(parseHm('08:00')).toBe(480);
    expect(parseHm('8:05')).toBe(485);
    expect(parseHm('24:00')).toBeNull();
    expect(parseHm('12:60')).toBeNull();
    expect(parseHm('noon')).toBeNull();
    expect(parseHm(undefined)).toBeNull();
  });

  it('tests windows, including ones that wrap past midnight', () => {
    expect(inWindow(1390, 1290, 480)).toBe(true); // 23:10 in 21:30–08:00
    expect(inWindow(10, 1290, 480)).toBe(true);
    expect(inWindow(479, 1290, 480)).toBe(true);
    expect(inWindow(480, 1290, 480)).toBe(false); // the end is exclusive
    expect(inWindow(1289, 1290, 480)).toBe(false);
    expect(inWindow(1290, 1290, 480)).toBe(true); // the start is inclusive
    expect(inWindow(780, 720, 840)).toBe(true); // a same-day nap window
    expect(inWindow(840, 720, 840)).toBe(false);
    expect(inWindow(600, 600, 600)).toBe(false); // from === to: never quiet
  });

  it('falls back to the default window and to the device zone', () => {
    expect(quietWindow(undefined)).toEqual({ from: 1290, to: 480 });
    expect(quietWindow({ tz: 'UTC', quiet: { from: 'x', to: '08:00' } })).toEqual({ from: 1290, to: 480 });
    expect(quietWindow({ tz: 'UTC', quiet: { from: '23:00', to: '06:30' } })).toEqual({ from: 1380, to: 390 });
    expect(localMinutes(XMAS_19_UTC, { tz: 'Nowhere/Nope' })).toBe(localMinutes(XMAS_19_UTC, { tz: deviceZone() }));
    expect(localMinutes(XMAS_19_UTC, undefined)).toBe(localMinutes(XMAS_19_UTC, { tz: deviceZone() }));
  });

  it('knows when a place is quiet', () => {
    const lisbon = { tz: 'Europe/Lisbon' };
    expect(isQuietAt(Date.UTC(2026, 11, 25, 23, 10), lisbon)).toBe(true);
    expect(isQuietAt(Date.UTC(2026, 11, 25, 12, 0), lisbon)).toBe(false);
    // the same instant is the middle of the morning in Auckland
    expect(isQuietAt(Date.UTC(2026, 11, 25, 23, 10), { tz: 'Pacific/Auckland' })).toBe(false);
    expect(isQuietAt(Date.UTC(2026, 11, 25, 23, 10), { tz: 'Europe/Lisbon', quiet: { from: '09:00', to: '09:00' } })).toBe(false);
    expect(isQuietAt(Date.UTC(2026, 11, 25, 13, 30), { tz: 'Europe/Lisbon', quiet: { from: '13:00', to: '14:00' } })).toBe(true);
  });

  it('finds the end of the quiet window on the minute', () => {
    expect(minutesUntil(480, 1390)).toBe(530);
    expect(minutesUntil(480, 470)).toBe(10);
    expect(minutesUntil(480, 480)).toBe(0);
    const at = Date.UTC(2026, 11, 25, 23, 10, 42, 500);
    const end = quietEnd(at, { tz: 'Europe/Lisbon' });
    expect(end).toBe(Date.UTC(2026, 11, 26, 8, 0));
    expect(zoneClock(end, 'Europe/Lisbon')).toMatchObject({ day: '2026-12-26', hour: 8, minute: 0 });
    // their 23:10 in Auckland → their 08:00 next morning
    const atNz = Date.UTC(2026, 11, 25, 10, 10);
    expect(zoneClock(atNz, 'Pacific/Auckland')).toMatchObject({ hour: 23, minute: 10 });
    expect(zoneClock(quietEnd(atNz, { tz: 'Pacific/Auckland' }), 'Pacific/Auckland')).toMatchObject({ day: '2026-12-26', hour: 8, minute: 0 });
  });
  it('ends at their clock time on the nights the clocks change', () => {
    const ends = (at: number, tz: string, quiet?: { from: string; to: string }) => {
      const c = zoneClock(quietEnd(at, { tz, quiet }), tz);
      return [c.day, c.hour, c.minute];
    };
    expect(ends(Date.UTC(2027, 2, 27, 23, 10), 'Europe/Lisbon')).toEqual(['2027-03-28', 8, 0]);
    expect(ends(Date.UTC(2027, 9, 30, 22, 10), 'Europe/Lisbon')).toEqual(['2027-10-31', 8, 0]);
    // Lord Howe Island moves by half an hour.
    expect(ends(Date.UTC(2027, 3, 3, 12), 'Australia/Lord_Howe')).toEqual(['2027-04-04', 8, 0]);
    // 01:30 does not exist that night: quiet is over when the skipped hour is, at 02:00.
    expect(ends(Date.UTC(2027, 2, 27, 23, 10), 'Europe/Lisbon', { from: '22:00', to: '01:30' })).toEqual(['2027-03-28', 2, 0]);
  });
});

describe('time for both', () => {
  it('reports each local time and the day offset', () => {
    const t = bothTimes(XMAS_19_UTC, 'Europe/Lisbon', 'Pacific/Auckland', 'en-GB');
    expect(t).toEqual({ mine: '19:00', theirs: '08:00', sameDay: false, theirDayOffset: 1 });
    const back = bothTimes(XMAS_19_UTC, 'Pacific/Auckland', 'Europe/Lisbon', 'en-GB');
    expect(back).toMatchObject({ mine: '08:00', theirs: '19:00', sameDay: false, theirDayOffset: -1 });
    expect(bothTimes(XMAS_19_UTC, 'Europe/Lisbon', 'Europe/Madrid', 'en-GB')).toMatchObject({ theirs: '20:00', sameDay: true, theirDayOffset: 0 });
  });

  it('uses my own time when there is no partner', () => {
    expect(bothTimes(XMAS_19_UTC, 'Europe/Lisbon', null, 'en-GB')).toEqual({ mine: '19:00', theirs: '19:00', sameDay: true, theirDayOffset: 0 });
  });

  it('lets the locale choose 12- or 24-hour and survives a bad zone', () => {
    expect(clockText(XMAS_19_UTC, 'Europe/Lisbon', 'en-US').replace(/\s/g, ' ')).toBe('7:00 PM');
    expect(clockText(XMAS_19_UTC, 'Europe/Lisbon', 'en-GB')).toBe('19:00');
    expect(typeof clockText(XMAS_19_UTC, 'Bad/Zone', 'en-GB')).toBe('string');
  });
});

describe('zone names', () => {
  it('turns a zone into a city', () => {
    expect(zoneCity('Europe/Lisbon')).toBe('Lisbon');
    expect(zoneCity('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(zoneCity('UTC')).toBe('UTC');
  });

  it('lists zones with the device zone first and no duplicates', () => {
    const list = zoneChoices('Europe/Lisbon', ['Pacific/Auckland']);
    expect(list[0]).toBe('Europe/Lisbon');
    expect(list[1]).toBe('Pacific/Auckland');
    expect(new Set(list).size).toBe(list.length);
    expect(list.length).toBeGreaterThan(50);
  });
});
