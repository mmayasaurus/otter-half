import { describe, expect, it } from 'vitest';
import { DAY_MS } from '../config';
import { homecoming, monthBefore, paidToday, shown, starsFor, tierFor, utcMonth } from './shelf';
import { dialect, throwback, throwbackMonths } from './throwback';
import type { ShelfRow } from './types';

const NOW = Date.UTC(2026, 5, 20);
const row = (id: string, days: number, more: Partial<ShelfRow> = {}): ShelfRow => ({
  id, month: '2026-05', pending: false, v: 1, phrase: 'x', glyph: ['🌙', '🌙', '💤'], spares: [], value: 2, cat: 'us', src: 'card',
  maker: 'a', guesser: 'b', outcome: 'solved', guesses: ['x'], points: 2, runAfter: 1, newBest: false, at: NOW - days * DAY_MS, ...more,
});

describe('throwback', () => {
  const rows = [row('a', 15), row('b', 20), row('c', 90), row('young', 13), row('exact', 14), row('missed', 40, { outcome: 'missed' })];
  it('is the same all day and never young or unsolved', () => {
    const picks = Array.from({ length: 60 }, (_, i) => throwback(rows, `d${i}`, 'me', NOW)!.id);
    expect(new Set(picks)).toEqual(new Set(['a', 'b', 'c']));
    expect(throwback([...rows].reverse(), 'd1', 'me', NOW)!.id).toBe(picks[1]);
  });
  it('is nothing when there is nothing', () => expect(throwback([row('young', 3)], 'd', 'me', NOW)).toBeNull());
  it('looks at two recent months and one older', () => {
    expect(throwbackMonths(['2026-06'], 'd', 'me')).toEqual(['2026-06']);
    const m = throwbackMonths(['2026-06', '2026-05', '2026-04', '2026-03'], 'd', 'me');
    expect(m.slice(0, 2)).toEqual(['2026-06', '2026-05']);
    expect(['2026-04', '2026-03']).toContain(m[2]);
  });
});

it('dialect counts for the pair', () => {
  expect(dialect([row('a', 1), row('b', 2, { glyph: ['🍝', '💤', '🌊'] })])).toEqual(['💤', '🌙', '🍝']);
  expect(dialect([])).toEqual([]);
});

describe('shelf entries', () => {
  it('months', () => {
    expect(utcMonth(Date.UTC(2026, 0, 31, 23, 59))).toBe('2026-01');
    expect([monthBefore('2026-01'), monthBefore('2026-11')]).toEqual(['2025-12', '2026-10']);
  });
  it('filters', () => {
    const e = row('a', 1, { src: 'bottle', outcome: 'missed', hearts: { a: true } });
    expect((['all', 'solved', 'hearted', 'bottles', 'away'] as const).map((f) => shown(e, f))).toEqual([true, false, true, true, true]);
    expect(shown({ ...e, hearts: { a: null as never } }, 'hearted')).toBe(false);
  });
  it('stars and the daily limit', () => {
    expect([row('a', 1), row('a', 1, { guesses: ['x', 'y'] }), row('a', 1, { outcome: 'missed' })].map(starsFor)).toEqual([2, 1, 0]);
    expect(paidToday([row('a', 1, { paid: { me: 'd' } }), row('b', 1, { paid: { me: 'c' } })], 'me', 'd')).toBe(1);
    expect([tierFor({ outcome: 'solved' }, 3), tierFor({ outcome: 'solved' }, 4), tierFor({ outcome: 'stumped' }, 0)]).toEqual(['quick', 'none', 'none']);
  });
  it('tells what came home', () => {
    const { fresh, old } = homecoming([row('a', 1), row('b', 2), row('c', 15), row('d', 3, { seen: { a: 5 } })], 'a', NOW);
    expect([fresh.map((e) => e.id), old.map((e) => e.id)]).toEqual([['b', 'a'], ['c']]);
  });
});
