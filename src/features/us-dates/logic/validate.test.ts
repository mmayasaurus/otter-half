import { describe, expect, it } from 'vitest';
import { DATES } from '../content/dates';
import type { DateCard } from '../types';
import { validateDeck } from './validate';

const change = (id: string, patch: Partial<DateCard>): DateCard[] => DATES.map((c) => (c.id === id ? { ...c, ...patch } : c));

describe('validateDeck', () => {
  it('has nothing to say about the shipped deck', () => {
    expect(validateDeck(DATES, 16)).toEqual([]);
    expect(DATES.length).toBeGreaterThanOrEqual(160);
  });
  it('finds a duplicate id, long lines and an impossible card', () => {
    expect(validateDeck(change('d002', { id: 'd001' }), 16)).toContain('d001: id used twice');
    expect(validateDeck(change('d020', { how: ['x'.repeat(89), 'ok'] }), 16)).toContain('d020: how line 1 is 89 long');
    expect(validateDeck(change('d020', { twist: 'x'.repeat(89) }), 16)).toContain('d020: twist is 89 long');
    expect(validateDeck(change('d020', { title: 'x'.repeat(37) }), 16)).toContain('d020: title is 37 long');
    expect(validateDeck(change('d020', { apart: false, sameRoom: false }), 16)).toContain('d020: works neither apart nor together');
  });
  it('finds a missing card and a coverage hole', () => {
    expect(validateDeck(DATES.slice(0, -1), 16)).toContain('care: 15 cards, needs exactly 16');
    const noQuietDaysOut = DATES.map((c) => (c.len === 'day' && c.place === 'out' && c.energy === 'low' ? { ...c, cost: 'low' as const } : c));
    const wrong = validateDeck(noQuietDaysOut, 16);
    expect(wrong).toContain('jar coverage day/out/together: 0 cards, needs 3');
    expect(wrong).toContain('jar coverage day/out/apart: 0 cards, needs 3');
  });
  it('scales its counts with the size of a category', () => {
    expect(validateDeck(DATES, 24).some((w) => w.startsWith('home:'))).toBe(true);
  });
});
