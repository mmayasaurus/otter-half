import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dateLabel, deviceDay, timeLabel, timeOfDay, whenLabel } from './dates';
import { setDeviceForTests } from './env';

const at = (y: number, m: number, d: number, h = 12, min = 0): Date => new Date(y, m - 1, d, h, min);
const NOW = at(2026, 3, 11); // a Wednesday

beforeEach(() => setDeviceForTests({ locale: 'en-GB', hour12: true }));
afterEach(() => setDeviceForTests({ locale: null, hour12: null, dev: null }));

describe('timeOfDay', () => {
  it.each([
    [3, 59, 'late'], [4, 0, 'morning'], [11, 59, 'morning'], [12, 0, 'midday'], [16, 59, 'midday'],
    [17, 0, 'evening'], [21, 29, 'evening'], [21, 30, 'late'], [0, 0, 'late'],
  ])('%i:%i is %s', (h, m, part) => expect(timeOfDay(at(2026, 3, 11, h, m))).toBe(part));
});

describe('deviceDay', () => {
  it('turns over at 04:00', () => {
    expect(deviceDay(at(2026, 3, 12, 3, 59))).toBe('2026-03-11');
    expect(deviceDay(at(2026, 3, 12, 4, 0))).toBe('2026-03-12');
    expect(deviceDay(at(2027, 1, 1, 1, 0))).toBe('2026-12-31');
  });
});

describe('dateLabel', () => {
  it.each([
    ['2026-03-11', 'today'], ['2026-03-12', 'tomorrow'], ['2026-03-10', 'yesterday'], ['2026-03-14', 'Saturday'],
    ['2026-03-17', 'Tuesday'], ['2026-03-18', '18 March'], ['2026-03-08', 'last Sunday'], ['2026-03-04', '4 March'],
    ['2027-01-02', '2 January 2027'],
  ])('soft %s is %s', (day, label) => expect(dateLabel(day, 'soft', NOW)).toBe(label));

  it('has short and long forms, day first', () => {
    expect(dateLabel('2026-03-14', 'short', NOW)).toBe('Sat 14 Mar');
    expect(dateLabel('2027-01-02', 'short', NOW)).toBe('2 Jan 2027');
    expect(dateLabel('2026-03-14', 'long', NOW)).toBe('Saturday 14 March');
    expect(dateLabel('2027-01-02', 'long', NOW)).toBe('Saturday 2 January 2027');
  });

  it.each(['en-US', 'en-CA', 'en-PH'])('puts the month first on %s', (locale) => {
    setDeviceForTests({ locale });
    expect(dateLabel('2026-03-18', 'soft', NOW)).toBe('March 18');
    expect(dateLabel('2027-01-02', 'soft', NOW)).toBe('January 2, 2027');
    expect(dateLabel('2026-03-14', 'short', NOW)).toBe('Sat, Mar 14');
    expect(dateLabel('2027-01-02', 'short', NOW)).toBe('Jan 2, 2027');
    expect(dateLabel('2026-03-14', 'long', NOW)).toBe('Saturday, March 14');
    expect(dateLabel('2027-01-02', 'long', NOW)).toBe('Saturday, January 2, 2027');
  });

  it('reads a DayKey against the 04:00 day and a Date against the calendar', () => {
    const lateNight = at(2026, 3, 12, 1, 30);
    expect(dateLabel('2026-03-11', 'soft', lateNight)).toBe('today');
    expect(dateLabel(at(2026, 3, 11), 'soft', lateNight)).toBe('yesterday');
  });

  it('refuses a malformed day key in dev and shows it as it is in production', () => {
    expect(() => dateLabel('2026-02-30', 'soft', NOW)).toThrow('day key');
    setDeviceForTests({ dev: false });
    expect(dateLabel('soon', 'soft', NOW)).toBe('soon');
  });
});

describe('timeLabel', () => {
  it('follows the hour cycle', () => {
    expect(timeLabel(at(2026, 3, 11, 18, 30))).toBe('6:30 pm');
    expect(timeLabel(at(2026, 3, 11, 18))).toBe('6 pm');
    expect(timeLabel(at(2026, 3, 11, 0, 5))).toBe('12:05 am');
    setDeviceForTests({ hour12: false });
    expect(timeLabel(at(2026, 3, 11, 18, 30))).toBe('18:30');
    expect(timeLabel(at(2026, 3, 11, 6, 5))).toBe('06:05');
  });
});

describe('whenLabel', () => {
  const evening = at(2026, 3, 11, 21, 0);
  it.each<[Date, Date, string]>([
    [at(2026, 3, 11, 12, 0), NOW, 'now'],
    [at(2026, 3, 11, 11, 0), NOW, 'now'],
    [at(2026, 3, 11, 12, 44), NOW, 'in a little while'],
    [at(2026, 3, 11, 12, 45), NOW, 'around 1 pm'],
    [at(2026, 3, 11, 18, 20), NOW, 'around 6:30 pm'],
    [at(2026, 3, 12, 2, 0), evening, 'later tonight'],
    [at(2026, 3, 12, 2, 0), NOW, 'tomorrow night'],
    [at(2026, 3, 12, 4, 0), evening, 'tomorrow morning'],
    [at(2026, 3, 12, 12, 0), NOW, 'tomorrow afternoon'],
    [at(2026, 3, 12, 17, 0), NOW, 'tomorrow evening'],
    [at(2026, 3, 12, 21, 30), NOW, 'tomorrow night'],
    [at(2026, 3, 14), NOW, 'Saturday'],
    [at(2026, 3, 30), NOW, '30 March'],
  ])('%s from %s is %s', (target, now, label) => {
    expect(whenLabel(target, now)).toBe(label);
    expect(whenLabel(target.getTime(), now)).toBe(label);
  });

  it('never counts down, whatever the distance', () => {
    for (let minutes = -60; minutes < 60 * 24 * 12; minutes += 17) {
      expect(whenLabel(NOW.getTime() + minutes * 60_000, NOW)).not.toMatch(/\d\s*(left|remaining|min|h\b)/);
    }
  });
});
