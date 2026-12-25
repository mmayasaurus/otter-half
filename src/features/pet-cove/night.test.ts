import { describe, expect, it } from 'vitest';
import { addDays, dockMode, isEvening, isMorning, lastNight, morningCard, nightOf, parseClock, prevDay } from './night';

describe('evening and morning windows', () => {
  it('evening runs from my hour until the night ends', () => {
    expect(isEvening(17, 18)).toBe(false);
    expect(isEvening(18, 18)).toBe(true);
    expect(isEvening(23, 18)).toBe(true);
    expect(isEvening(0, 18)).toBe(true);
    expect(isEvening(4, 18)).toBe(true);
    expect(isEvening(5, 18)).toBe(false);
    expect(isEvening(19)).toBe(false);
    expect(isEvening(20)).toBe(true);
    expect(isEvening(21, 23)).toBe(false);
  });
  it('morning is from the end of the night to noon', () => {
    expect([4, 5, 7, 11, 12].map(isMorning)).toEqual([false, true, true, true, false]);
  });
});

describe('day keys', () => {
  it('steps over month, year and leap boundaries', () => {
    expect(prevDay('2026-03-01')).toBe('2026-02-28');
    expect(prevDay('2028-03-01')).toBe('2028-02-29');
    expect(prevDay('2027-01-01')).toBe('2026-12-31');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-05-10', 0)).toBe('2026-05-10');
  });
  it('names a night for the evening it began', () => {
    expect(nightOf('2026-05-10', 21)).toBe('2026-05-10');
    expect(nightOf('2026-05-11', 2)).toBe('2026-05-10');
    expect(nightOf('2026-05-11', 5)).toBe('2026-05-11');
    expect(lastNight('2026-05-11', 7)).toBe('2026-05-10');
    expect(lastNight('2026-05-11', 2)).toBe('2026-05-09');
  });
});

describe('dockMode', () => {
  const base = { evening: true, mine: false, state: 'open' as const, tonight: '2026-05-10' };
  it('opens in the evening until I hold', () => {
    expect(dockMode(base)).toBe('open');
    expect(dockMode({ ...base, state: 'kelp-solo' })).toBe('open'); // the partner holds: still an invitation
    expect(dockMode({ ...base, evening: false })).toBe('hidden');
    expect(dockMode({ ...base, mine: true, state: 'kelp-solo' })).toBe('hidden');
    expect(dockMode({ ...base, state: 'rafted' })).toBe('hidden');
  });
  it('collapses for tonight only after "Not yet"', () => {
    expect(dockMode({ ...base, dismissedNight: '2026-05-10' })).toBe('collapsed');
    expect(dockMode({ ...base, dismissedNight: '2026-05-09' })).toBe('open');
  });
  it('can be opened by hand at any hour, unless I already hold', () => {
    expect(dockMode({ ...base, evening: false, forced: true })).toBe('open');
    expect(dockMode({ ...base, dismissedNight: '2026-05-10', forced: true })).toBe('open');
    expect(dockMode({ ...base, mine: true, forced: true })).toBe('hidden');
  });
});

describe('morningCard', () => {
  const base = { hour: 7, lastNightKey: '2026-05-10', state: 'open' as const, mine: false };
  it('follows the table in 3.6', () => {
    expect(morningCard({ ...base, state: 'rafted', mine: true })).toBe('rafted');
    expect(morningCard({ ...base, state: 'anchored', mine: false })).toBe('anchored');
    expect(morningCard({ ...base, state: 'kelp-solo', mine: false })).toBe('anchored');
    expect(morningCard({ ...base, state: 'anchored', mine: true })).toBe('kelp');
    expect(morningCard(base)).toBeNull();
  });
  it('shows once per night and only in the morning', () => {
    expect(morningCard({ ...base, state: 'rafted', seenNight: '2026-05-10' })).toBeNull();
    expect(morningCard({ ...base, state: 'rafted', seenNight: '2026-05-09' })).toBe('rafted');
    expect(morningCard({ ...base, state: 'rafted', hour: 13 })).toBeNull();
    expect(morningCard({ ...base, state: 'rafted', hour: 3 })).toBeNull();
  });
});

describe('parseClock', () => {
  it('reads HH:MM and rejects the rest', () => {
    expect(parseClock('21:30')).toBe(21 * 60 + 30);
    expect(parseClock('7:05')).toBe(7 * 60 + 5);
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock('12:60')).toBeNull();
    expect(parseClock('noon')).toBeNull();
    expect(parseClock(null)).toBeNull();
  });
});
