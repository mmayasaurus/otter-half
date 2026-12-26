import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { mountedWidgets, orderCards, pruneDismissed } from '../logic';
import type { HomeCard } from '../types';

const card = (id: string, priority: number, dismissible?: boolean): HomeCard => ({
  id, priority, dismissible, render: () => createElement('div'),
});
const ids = (cards: HomeCard[]): string[] => cards.map((c) => c.id);

describe('orderCards', () => {
  it('sorts by priority descending, then id', () => {
    const r = orderCards([card('b', 20), card('a', 20), card('z', 90)], {}, { firstDay: false });
    expect(ids(r.visible)).toEqual(['z', 'a', 'b']);
  });
  it('hides dismissed cards but never pinned ones', () => {
    const r = orderCards([card('a', 50), card('p', 40, false)], { a: '2026-12-01', p: '2026-12-01' }, { firstDay: false });
    expect(ids(r.visible)).toEqual(['p']);
  });
  it('does not trip over ids that look like object members', () => {
    expect(ids(orderCards([card('constructor', 5)], {}, { firstDay: false }).visible)).toEqual(['constructor']);
  });
  it('keeps the two highest pinned cards', () => {
    const r = orderCards([card('p1', 10, false), card('p2', 90, false), card('p3', 50, false), card('n', 1)], {}, { firstDay: false });
    expect(ids(r.visible)).toEqual(['p2', 'p3', 'n']);
  });
  it('splits four and four and drops the rest', () => {
    const many = Array.from({ length: 11 }, (_, i) => card(`c${String(i).padStart(2, '0')}`, 100 - i));
    const r = orderCards(many, {}, { firstDay: false });
    expect(ids(r.visible)).toEqual(['c00', 'c01', 'c02', 'c03']);
    expect(ids(r.more)).toEqual(['c04', 'c05', 'c06', 'c07']);
  });
  it('shows a single card on the first day', () => {
    const r = orderCards([card('a', 1), card('b', 2)], {}, { firstDay: true });
    expect(ids(r.visible)).toEqual(['b']);
    expect(r.more).toEqual([]);
  });
  it('clamps priorities and keeps the higher of duplicate ids', () => {
    const r = orderCards([card('big', 900), card('a', 100), card('d', 5), card('d', 60), card('nan', Number.NaN)], {}, { firstDay: false });
    expect(r.visible.map((c) => [c.id, c.priority])).toEqual([['a', 100], ['big', 100], ['d', 60], ['nan', 0]]);
  });
});

describe('pruneDismissed', () => {
  const diff = (a: string, b: string): number => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);
  it('forgets dismissals older than 60 days', () => {
    const r = pruneDismissed({ old: '2026-10-01', edge: '2026-10-25', fresh: '2026-12-20' }, '2026-12-24', diff);
    expect(Object.keys(r.kept)).toEqual(['edge', 'fresh']);
    expect(r.dropped).toEqual(['old']);
  });
});

it('mounts unread first, then recently opened, then registry order, and keeps registry order between them', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  expect(mountedWidgets(ids, new Set(['e']), ['gone', 'd', 'c'], 4)).toEqual(['a', 'c', 'd', 'e']);
  expect(mountedWidgets(ids, new Set(), ['f', 'e', 'd'], 2)).toEqual(['e', 'f']);
  expect(mountedWidgets(ids, new Set(), [], 3)).toEqual(['a', 'b', 'c']);
  expect(mountedWidgets(ids, new Set(['']), [], 99)).toEqual(ids);
});
