import { describe, expect, it } from 'vitest';
import { zoneClock } from '@/kits/us-common-kit';
import { cityOf, differenceLine, minutesAhead } from './places';

const AT = Date.UTC(2026, 11, 25, 12);
const line = (mine: string, theirs: string): string => differenceLine('Sam', minutesAhead(zoneClock(AT, mine), zoneClock(AT, theirs)));

describe('places', () => {
  it('names the city of a zone', () => {
    expect(cityOf('Europe/Lisbon')).toBe('Lisbon');
    expect(cityOf('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(cityOf('UTC')).toBe('UTC');
    expect(cityOf('Etc/GMT+3')).toBe('Etc/GMT+3');
  });

  it('says how far apart the clocks are', () => {
    expect(line('Europe/Lisbon', 'Europe/London')).toBe('Same time for you both');
    expect(line('UTC', 'Asia/Shanghai')).toBe('Sam is 8 hours ahead');
    expect(line('Asia/Kolkata', 'UTC')).toBe('Sam is 5 hours 30 minutes behind');
    expect(line('Asia/Kolkata', 'Asia/Kathmandu')).toBe('Sam is 15 minutes ahead');
    expect(differenceLine('Sam', 45)).toBe('Sam is 45 minutes ahead');
    expect(differenceLine('Sam', 60)).toBe('Sam is 1 hour ahead');
  });

  it('counts across midnight, and rounds a minute that ticked over', () => {
    expect(line('America/Los_Angeles', 'Pacific/Auckland')).toBe('Sam is 21 hours ahead');
    expect(minutesAhead({ day: '2026-12-25', hour: 9, minute: 59, weekday: 5 }, { day: '2026-12-25', hour: 11, minute: 0, weekday: 5 })).toBe(60);
  });
});
