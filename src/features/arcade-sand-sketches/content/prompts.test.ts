import { describe, expect, it } from 'vitest';
import { PROMPTS, promptOfTheDay } from './prompts';

describe('drawing prompts', () => {
  it('has forty different ones', () => {
    expect(PROMPTS).toHaveLength(40);
    expect(new Set(PROMPTS).size).toBe(40);
  });
  it('starts from the same idea for both of us all day, and moves on tomorrow', () => {
    const days = Array.from({ length: 28 }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`).map(promptOfTheDay);
    expect(days.every((i) => PROMPTS[i])).toBe(true);
    expect(promptOfTheDay('2026-02-01')).toBe(days[0]);
    expect(new Set(days).size).toBeGreaterThan(12);
  });
});
