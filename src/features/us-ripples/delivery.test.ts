import { describe, expect, it } from 'vitest';
import {
  cleanHours, clockLabel, dayInTz, localParts, minutesOfDay, nextLocalTime, parseClock, planDelivery, safeTz,
  scheduledId, shiftDay, wallToUtc, zoneOffsetMs,
} from './delivery';

const NY = 'America/New_York';
const TOKYO = 'Asia/Tokyo';
const utc = (y: number, mo: number, d: number, h = 0, mi = 0): number => Date.UTC(y, mo - 1, d, h, mi);

describe('local parts in two zones', () => {
  const t = utc(2026, 1, 15, 3, 30); // 03:30 UTC
  it('reads New York (UTC-5 in winter)', () => {
    expect(localParts(t, NY)).toMatchObject({ year: 2026, month: 1, day: 14, hour: 22, minute: 30 });
    expect(minutesOfDay(t, NY)).toBe(22 * 60 + 30);
    expect(dayInTz(t, NY)).toBe('2026-01-14');
    expect(zoneOffsetMs(t, NY)).toBe(-5 * 3_600_000);
  });
  it('reads Tokyo (UTC+9, no DST)', () => {
    expect(minutesOfDay(t, TOKYO)).toBe(12 * 60 + 30);
    expect(dayInTz(t, TOKYO)).toBe('2026-01-15');
    expect(zoneOffsetMs(t, TOKYO)).toBe(9 * 3_600_000);
  });
  it('midnight reads as 0 minutes, not 1440', () => {
    expect(minutesOfDay(utc(2026, 1, 15, 15, 0), TOKYO)).toBe(0);
  });
  it('falls back from an invalid zone', () => {
    expect(safeTz('Not/AZone', TOKYO)).toBe(TOKYO);
    expect(safeTz(undefined, 'Also/Bad')).toBe('UTC');
    expect(safeTz(NY, TOKYO)).toBe(NY);
  });
});

describe('nextLocalTime', () => {
  it('finds later today, or tomorrow when the time has passed', () => {
    const after = utc(2026, 1, 15, 12, 0); // 07:00 in New York
    expect(nextLocalTime(after, NY, 9 * 60)).toBe(utc(2026, 1, 15, 14, 0));
    expect(nextLocalTime(after, NY, 6 * 60)).toBe(utc(2026, 1, 16, 11, 0));
  });
  it('is strictly after: the same minute rolls to the next day', () => {
    const seven = utc(2026, 1, 15, 12, 0);
    expect(nextLocalTime(seven, NY, 7 * 60)).toBe(utc(2026, 1, 16, 12, 0));
  });
  it('crosses the spring-forward change (8 March 2026, New York)', () => {
    const evening = utc(2026, 3, 8, 3, 0); // 22:00 EST on 7 March
    const next7 = nextLocalTime(evening, NY, 7 * 60);
    expect(next7).toBe(utc(2026, 3, 8, 11, 0)); // 07:00 EDT = 11:00 UTC
    expect(minutesOfDay(next7, NY)).toBe(7 * 60);
    expect(dayInTz(next7, NY)).toBe('2026-03-08');
  });
  it('crosses the fall-back change (1 November 2026, New York)', () => {
    const evening = utc(2026, 11, 1, 2, 0); // 22:00 EDT on 31 October
    const next7 = nextLocalTime(evening, NY, 7 * 60);
    expect(next7).toBe(utc(2026, 11, 1, 12, 0)); // 07:00 EST = 12:00 UTC
    expect(minutesOfDay(next7, NY)).toBe(7 * 60);
  });
  it('wallToUtc agrees with the zone on ordinary days', () => {
    expect(wallToUtc(2026, 7, 4, 21 * 60, TOKYO)).toBe(utc(2026, 7, 4, 12, 0));
    expect(wallToUtc(2026, 7, 4, 21 * 60, NY)).toBe(utc(2026, 7, 5, 1, 0));
  });
});

describe('good morning delivery', () => {
  const hours = { am: 420, pm: 1260 };
  const nyAt = (h: number, mi: number): number => wallToUtc(2026, 1, 15, h * 60 + mi, NY);

  it('delivers now from two hours before to five hours after the chosen time', () => {
    expect(planDelivery('morning', nyAt(5, 0), NY, hours).deliverAt).toBeUndefined();
    expect(planDelivery('morning', nyAt(7, 0), NY, hours).deliverAt).toBeUndefined();
    expect(planDelivery('morning', nyAt(11, 59), NY, hours).deliverAt).toBeUndefined();
  });
  it('schedules one minute before the window and at its closing minute', () => {
    const early = planDelivery('morning', nyAt(4, 59), NY, hours);
    expect(early.deliverAt).toBe(nyAt(7, 0));
    expect(early.day).toBe('2026-01-15');
    const late = planDelivery('morning', nyAt(12, 0), NY, hours);
    expect(late.deliverAt).toBe(wallToUtc(2026, 1, 16, 420, NY));
    expect(late.day).toBe('2026-01-16');
  });
  it('sent at 22:00 recipient time arrives with their next morning', () => {
    const plan = planDelivery('morning', nyAt(22, 0), NY, hours);
    expect(plan.deliverAt).toBe(wallToUtc(2026, 1, 16, 420, NY));
    expect(plan.effectiveAt).toBe(plan.deliverAt);
    expect(minutesOfDay(plan.deliverAt!, NY)).toBe(420);
  });
  it('honours custom hours', () => {
    const custom = { am: 9 * 60 + 30, pm: 1260 };
    expect(planDelivery('morning', nyAt(7, 29), NY, custom).deliverAt).toBe(nyAt(9, 30));
    expect(planDelivery('morning', nyAt(7, 30), NY, custom).deliverAt).toBeUndefined();
  });
  it('uses the recipient zone, not the sender zone', () => {
    const at = utc(2026, 1, 15, 22, 0); // 17:00 in New York, 07:00 next day in Tokyo
    expect(planDelivery('morning', at, TOKYO, hours).deliverAt).toBeUndefined();
    expect(planDelivery('morning', at, NY, hours).deliverAt).toBeDefined();
  });
});

describe('goodnight delivery', () => {
  const hours = { am: 420, pm: 1260 }; // 21:00
  const nyAt = (h: number, mi: number): number => wallToUtc(2026, 1, 15, h * 60 + mi, NY);

  it('delivers now from an hour before the chosen time', () => {
    expect(planDelivery('night', nyAt(20, 0), NY, hours)).toMatchObject({ day: '2026-01-15' });
    expect(planDelivery('night', nyAt(20, 0), NY, hours).deliverAt).toBeUndefined();
    expect(planDelivery('night', nyAt(23, 59), NY, hours).deliverAt).toBeUndefined();
  });
  it('schedules for this evening one minute before the window', () => {
    const plan = planDelivery('night', nyAt(19, 59), NY, hours);
    expect(plan.deliverAt).toBe(nyAt(21, 0));
    expect(plan.day).toBe('2026-01-15');
  });
  it('wraps past midnight: until seven hours after the chosen time it still delivers now', () => {
    const lateNight = planDelivery('night', nyAt(3, 59), NY, hours); // (1260 + 420) % 1440 = 240 = 04:00
    expect(lateNight.deliverAt).toBeUndefined();
    expect(lateNight.day).toBe('2026-01-14'); // belongs to the evening before
    const dawn = planDelivery('night', nyAt(4, 0), NY, hours);
    expect(dawn.deliverAt).toBe(nyAt(21, 0));
    expect(dawn.day).toBe('2026-01-15');
  });
  it('honours custom hours', () => {
    const custom = { am: 420, pm: 23 * 60 + 30 };
    expect(planDelivery('night', nyAt(22, 29), NY, custom).deliverAt).toBe(nyAt(23, 30));
    expect(planDelivery('night', nyAt(22, 30), NY, custom).deliverAt).toBeUndefined();
    expect(planDelivery('night', nyAt(6, 29), NY, custom).deliverAt).toBeUndefined();
    expect(planDelivery('night', nyAt(6, 30), NY, custom).deliverAt).toBeDefined();
  });
});

describe('deterministic ids', () => {
  const hours = { am: 420, pm: 1260 };
  it('two good mornings for the same recipient day share one id', () => {
    const a = planDelivery('morning', wallToUtc(2026, 1, 15, 22 * 60, NY), NY, hours);
    const b = planDelivery('morning', wallToUtc(2026, 1, 16, 6 * 60, NY), NY, hours);
    expect(scheduledId('morning', 'm_ari', a.day)).toBe(scheduledId('morning', 'm_ari', b.day));
    expect(scheduledId('morning', 'm_ari', a.day)).toBe('am.m_ari.2026-01-16');
  });
  it('a goodnight before and after midnight is the same sunset', () => {
    const a = planDelivery('night', wallToUtc(2026, 1, 15, 22 * 60, NY), NY, hours);
    const b = planDelivery('night', wallToUtc(2026, 1, 16, 60, NY), NY, hours);
    expect(scheduledId('night', 'm_ari', a.day)).toBe(scheduledId('night', 'm_ari', b.day));
  });
  it('differs by sender, kind and day and stays id-safe', () => {
    expect(scheduledId('morning', 'a', '2026-01-16')).not.toBe(scheduledId('night', 'a', '2026-01-16'));
    expect(scheduledId('morning', 'a', '2026-01-16')).not.toBe(scheduledId('morning', 'b', '2026-01-16'));
    expect(scheduledId('morning', 'a', '2026-01-16')).not.toBe(scheduledId('morning', 'a', '2026-01-17'));
    expect(scheduledId('night', 'we ird/id', '2026-01-16')).toMatch(/^[A-Za-z0-9._-]+$/);
  });
});

describe('helpers', () => {
  it('cleans stored hours into range and 15-minute steps', () => {
    expect(cleanHours(undefined)).toEqual({ am: 420, pm: 1260 });
    expect(cleanHours({ am: 100, pm: 2000 })).toEqual({ am: 240, pm: 1439 });
    expect(cleanHours({ am: 427, pm: 1262 })).toEqual({ am: 420, pm: 1260 });
    expect(cleanHours({ am: 'x', pm: null })).toEqual({ am: 420, pm: 1260 });
  });
  it('formats and parses clock labels', () => {
    expect(clockLabel(420)).toBe('07:00');
    expect(clockLabel(1439)).toBe('23:59');
    expect(parseClock('07:15')).toBe(435);
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock('soon')).toBeNull();
  });
  it('shifts day keys across month and year ends', () => {
    expect(shiftDay('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDay('2026-02-28', 1)).toBe('2026-03-01');
  });
});
