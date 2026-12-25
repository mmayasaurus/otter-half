import { describe, expect, it } from 'vitest';
import { dayPart, greeting, hashSeed } from './greeting';

describe('greeting', () => {
  it('splits the day into four parts', () => {
    expect(dayPart(4)).toBe('night');
    expect(dayPart(5)).toBe('morning');
    expect(dayPart(11)).toBe('morning');
    expect(dayPart(12)).toBe('afternoon');
    expect(dayPart(16)).toBe('afternoon');
    expect(dayPart(17)).toBe('evening');
    expect(dayPart(21)).toBe('evening');
    expect(dayPart(22)).toBe('night');
    expect(dayPart(0)).toBe('night');
  });
  it('uses the first name and is stable for a seed', () => {
    const a = greeting(8, 'Sam Rivers', '2026-12-25');
    const b = greeting(8, 'Sam Rivers', '2026-12-25');
    expect(a).toEqual(b);
    expect(a.title).toContain('Sam');
    expect(a.title).not.toContain('Rivers');
    expect(a.part).toBe('morning');
    expect(a.aside.length).toBeGreaterThan(5);
  });
  it('falls back to a friendly name', () => {
    expect(greeting(13, '   ', 'x').title).toContain('friend');
  });
  it('hashes deterministically', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });
});
