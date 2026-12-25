import { describe, expect, it } from 'vitest';
import type { TodayItem } from '@/core/registry';
import { isComplete, pillarOf, selectTodaySet } from '../logic';
import type { TodayEntry } from '../logic';
import { hash32 } from '../logic/hash';
import type { Pillar } from '../types';

const item = (id: string, order: number, over: Partial<TodayItem> = {}): TodayItem => ({
  id, order, label: id, icon: '🐚', state: 'open', link: `/f/${id}`, ...over,
});
const e = (id: string, pillar: Pillar | null, order: number): TodayEntry => ({ item: item(id, order), pillar });
const DAY = '2026-12-24';

const items: TodayEntry[] = [
  e('A', 'cove', 10), e('F', 'cove', 110), e('B', 'together', 20), e('G', 'together', 210),
  e('C', 'play', 300), e('D', 'play', 300), e('E', 'adventure', 400),
];
const cOrD = (day: string): string => (hash32(`${day}|C`) < hash32(`${day}|D`) ? 'C' : 'D');
const ids = (list: TodayItem[]): string[] => list.map((i) => i.id);

describe('selectTodaySet', () => {
  it('light takes three, one per pillar in order', () => {
    expect(ids(selectTodaySet({ items, pace: 'light', day: DAY, firstDay: false }))).toEqual(['A', 'B', cOrD(DAY)]);
  });
  it('regular takes four', () => {
    expect(ids(selectTodaySet({ items, pace: 'regular', day: DAY, firstDay: false }))).toEqual(['A', 'B', cOrD(DAY), 'E']);
  });
  it('lots takes five and fills by rank', () => {
    expect(ids(selectTodaySet({ items, pace: 'lots', day: DAY, firstDay: false }))).toEqual(['A', 'B', 'F', cOrD(DAY), 'E']);
  });
  it('caps at three on the first day', () => {
    expect(ids(selectTodaySet({ items, pace: 'lots', day: DAY, firstDay: true }))).toEqual(['A', 'B', cOrD(DAY)]);
  });
  it('fills from one pillar when there is nothing else', () => {
    const cove = [e('A', 'cove', 10), e('F', 'cove', 110), e('H', 'cove', 120)];
    expect(ids(selectTodaySet({ items: cove, pace: 'light', day: DAY, firstDay: false }))).toEqual(['A', 'F', 'H']);
  });
  it('keeps the lower order of duplicate ids', () => {
    const set = selectTodaySet({ items: [e('A', 'cove', 50), e('A', 'cove', 5)], pace: 'lots', day: DAY, firstDay: false });
    expect(set).toHaveLength(1);
    expect(set[0].order).toBe(5);
  });
  it('returns a shorter list rather than padding', () => {
    expect(selectTodaySet({ items: [], pace: 'lots', day: DAY, firstDay: false })).toEqual([]);
    expect(selectTodaySet({ items: [e('X', null, 1)], pace: 'regular', day: DAY, firstDay: false })).toHaveLength(1);
  });
  it('rotates equal orders by day and leaves unequal orders alone', () => {
    const days = Array.from({ length: 40 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    const picks = new Set(days.map((day) => ids(selectTodaySet({ items, pace: 'light', day, firstDay: false }))[2]));
    expect(picks).toEqual(new Set(['C', 'D']));
    for (const day of days) expect(ids(selectTodaySet({ items, pace: 'light', day, firstDay: false })).slice(0, 2)).toEqual(['A', 'B']);
  });
  it('does not depend on input order or on state', () => {
    const base = ids(selectTodaySet({ items, pace: 'lots', day: DAY, firstDay: false }));
    const shuffled = [...items].reverse().map((x) => ({ ...x, item: { ...x.item, state: 'done' as const } }));
    expect(ids(selectTodaySet({ items: shuffled, pace: 'lots', day: DAY, firstDay: false }))).toEqual(base);
  });
  it('lets an item without a pillar take part in the fill pass', () => {
    const set = selectTodaySet({ items: [e('X', null, 1), ...items], pace: 'lots', day: DAY, firstDay: false });
    expect(ids(set)).toContain('X');
  });
});

describe('pillarOf', () => {
  const manifests = [
    { id: 'us-tide', category: 'together' }, { id: 'us-tide-question', category: 'together' },
    { id: 'pet-cove', category: 'cove' }, { id: 'meta-x', category: 'system' },
  ];
  it('reads the module from the link first', () => {
    expect(pillarOf({ id: 'whatever', link: '/f/pet-cove?tab=1' }, manifests)).toBe('cove');
  });
  it('falls back to the longest id prefix', () => {
    expect(pillarOf({ id: 'us-tide-question.today', link: '/somewhere' }, manifests)).toBe('together');
  });
  it('gives null for system modules and strangers', () => {
    expect(pillarOf({ id: 'meta-x.a', link: '/f/meta-x' }, manifests)).toBeNull();
    expect(pillarOf({ id: 'nope', link: '/x' }, manifests)).toBeNull();
  });
});

it('counts done and saved as complete', () => {
  expect([{ state: 'open' }, { state: 'done' }, { state: 'saved-for-partner' }].map((x) => isComplete(x as TodayItem))).toEqual([false, true, true]);
});
