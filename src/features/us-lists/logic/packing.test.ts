import { describe, expect, it } from 'vitest';
import { normalizeName } from '@/kits/us-plan-kit';
import { DAY_MS, SEEDED_LISTS } from '../constants';
import { cheerLines, GREAT_MINDS, landedLines, nice, paddlingLines, pick } from '../content/copy';
import { BARE_ESSENTIALS, COUNTABLES, PACKING_WORDS, TAG_LABEL, TAG_PACKS, TRIP_TAGS } from '../content/packing.data';
import { STARTERS } from '../content/starters.data';
import type { HistoryDoc, ItemDoc, ListDoc, TemplateDoc } from '../types';
import { selectPurge } from './housekeeping';
import { bestTrip, planRescale, scaleFresh, scaleFromTrip, tagScore, tripLine } from './packing';
import { seedOps } from './seed';
import { instantiate, previewLine, snapshotTemplate, starterPacking } from './templates';
import { ME, Store, T0, TODAY, YOU, item, row } from './testkit';

const countables = new Map(COUNTABLES.map(([t, r]) => [normalizeName(t), r]));
const rate = (t: string) => countables.get(normalizeName(t));

describe('scaling', () => {
  it('counts nights', () => {
    expect([1, 4, 7, 20].map((n) => scaleFresh(n, 1))).toEqual([2, 5, 8, 8]);
    expect([1, 4, 7, 20].map((n) => scaleFresh(n, 0.5))).toEqual([2, 3, 5, 5]);
    expect(scaleFromTrip(4, 3, 6)).toBe(8);
    expect(scaleFromTrip(4, 3, 30)).toBe(10);
    expect(scaleFromTrip(1, 9, 1)).toBe(1);
    expect(scaleFromTrip(2, 0, 2)).toBe(4);
  });
  it('rescales only the countables, whoever typed the number', () => {
    const s = new Store();
    const rows = [
      row('a', 'socks', { perNight: true, adds: { [ME]: { at: T0, qty: 3 } }, adj: 1 }),
      row('b', 'tops', { perNight: true, adds: { [YOU]: { at: T0, qty: 2 } } }), row('c', 'book', { adds: { [ME]: { at: T0, qty: 2 } } }),
    ];
    rows.forEach((r) => s.docs.set(`us-lists.items/${r.id}`, r.data));
    s.apply(planRescale(rows, 2, 4));
    expect(s.rows().map((r) => r.view.qty)).toEqual([8, 4, 2]);
    // Down again, below what either of us typed, and with nobody's own number changed.
    s.apply(planRescale(s.rows(), 4, 1));
    expect(s.rows().map((r) => r.view.qty)).toEqual([2, 1, 2]);
    expect(s.rows()[1].data.adds).toEqual({ [YOU]: { at: T0, qty: 2 } });
  });
});

describe('like last time', () => {
  const trip = (id: string, tags: TemplateDoc['tags'], at: number): { id: string; data: TemplateDoc } => ({
    id, data: { title: id, emoji: '🧳', kind: 'packing', source: 'trip', items: [], tags, nights: 3, at },
  });
  it('picks the best overlap, newest on a tie, nothing without one', () => {
    const all = [trip('old', ['beach', 'city'], 1), trip('new', ['beach', 'city'], 2), trip('cold', ['cold'], 3)];
    expect(tagScore(['beach'], ['beach', 'city'])).toBe(0.5);
    expect(tagScore([], ['beach'])).toBe(0);
    expect(bestTrip(all, ['beach'])?.id).toBe('new');
    expect(bestTrip(all, ['work'])).toBeNull();
  });
  it('makes the trip again: snapshot, then new nights', () => {
    const list = { title: 'Lisbon', emoji: '🧳', kind: 'packing' as const, trip: { nights: 3, tags: ['city' as const] } };
    const snap = snapshotTemplate(list, [
      row('b', 'socks', { pos: 'a1', col: ME, perNight: true, adds: { [ME]: { at: T0, qty: 4 } }, done: true, doneAt: T0 }),
      row('a', 'keys', { pos: 'a0', col: 'both' }), row('x', 'gone', { deletedAt: T0 }),
    ], 'trip', T0);
    expect(snap).toMatchObject({ tags: ['city'], nights: 3, items: [{ title: 'keys', col: 'both' }, { title: 'socks', qty: 4, perNight: true }] });
    expect(instantiate(snap, { me: ME, partner: YOU, nights: 6, countableRate: rate })).toEqual([
      { title: 'keys', col: 'both', perNight: false }, { title: 'socks', col: ME, perNight: true, qty: 8 },
    ]);
  });
  it('leaves finished to-dos and dates out of a template, and keeps the dates in a copy for now', () => {
    const list = { title: 'To-dos', emoji: '✅', kind: 'todo' as const };
    const rows = [row('1', 'call mum', { due: TODAY, time: '10:00' }), row('2', 'done ages ago', { done: true, doneAt: T0 - 60 * DAY_MS, pos: 'a1' })];
    expect(snapshotTemplate(list, rows, 'saved', T0).items).toEqual([{ title: 'call mum' }]);
    const copy = snapshotTemplate(list, rows, 'saved', T0, { dated: true });
    expect(instantiate(copy, { me: ME, partner: null })).toEqual([{ title: 'call mum', day: TODAY, time: '10:00' }]);
  });
  it('carries quantities, notes and repeats of other lists as they were', () => {
    const inputs = instantiate({ kind: 'groceries', items: [{ title: 'eggs', qty: 6, unit: 'pack', note: 'free range', section: 'dairy' }] }, { me: ME, partner: null });
    expect(inputs).toEqual([{ title: 'eggs', qty: 6, unit: 'pack', note: 'free range', section: 'dairy' }]);
  });
});

describe('bundled content', () => {
  it('keeps the essentials small, with a pane each', () => {
    expect(BARE_ESSENTIALS.length).toBeLessThanOrEqual(22);
    const both = instantiate({ kind: 'packing', items: [...BARE_ESSENTIALS] }, { me: ME, partner: YOU, nights: 4, countableRate: rate });
    expect(new Set(both.map((i) => i.col))).toEqual(new Set([ME, YOU, 'both']));
    expect(both.find((i) => i.title === 'socks')?.qty).toBe(5);
    expect(both.find((i) => i.title === 'tops')?.qty).toBe(3);
    const solo = instantiate({ kind: 'packing', items: [...BARE_ESSENTIALS] }, { me: ME, partner: null, nights: 4 });
    expect(solo.some((i) => i.col === YOU)).toBe(false);
  });
  it('adds a pack of five to eight per tag, without repeats', () => {
    for (const t of TRIP_TAGS) {
      expect(TAG_PACKS[t.id].length, t.id).toBeGreaterThanOrEqual(5);
      expect(TAG_PACKS[t.id].length, t.id).toBeLessThanOrEqual(8);
      expect(TAG_LABEL[t.id]).toBe(t.label);
    }
    const all = starterPacking(BARE_ESSENTIALS, TAG_PACKS, ['beach', 'beach', 'abroad']);
    expect(all).toHaveLength(BARE_ESSENTIALS.length + TAG_PACKS.beach.length + TAG_PACKS.abroad.length);
  });
  it('has a rate for every countable word and a real vocabulary', () => {
    expect(COUNTABLES.length).toBeGreaterThanOrEqual(20);
    expect(PACKING_WORDS.length).toBeGreaterThanOrEqual(110);
    expect(new Set(PACKING_WORDS.map(normalizeName)).size).toBe(PACKING_WORDS.length);
    expect(rate('T-shirts')).toBe(0.5);
  });
  it('ships the five starters at their sizes', () => {
    expect(STARTERS.map((s) => [s.kind, s.items.length])).toEqual([['groceries', 14], ['groceries', 8], ['checklist', 9], ['todo', 8], ['packing', 16]]);
    for (const s of STARTERS) expect(s.title.length).toBeLessThanOrEqual(40);
  });
  it('words things kindly', () => {
    const lines = [...GREAT_MINDS, ...landedLines(3, 9), ...cheerLines('Sam'), ...paddlingLines('Sam')];
    expect(lines.every((l) => !/forgot|overdue|late/i.test(l))).toBe(true);
    expect(pick(GREAT_MINDS, 'abc')).toBe(pick(GREAT_MINDS, 'abc'));
    expect([nice('oat milk'), nice('eReader'), nice('Élan')]).toEqual(['Oat milk', 'eReader', 'Élan']);
    expect(previewLine(24, 4, true)).toBe('24 things, scaled for 4 nights');
    expect(tripLine(1, ['beach', 'city'], TAG_LABEL)).toBe('1 night · Beach, City');
  });
});

describe('seeding and housekeeping', () => {
  it('seeds identical lists on both phones and only what is missing', () => {
    expect(seedOps(() => false)).toEqual(seedOps(() => false));
    expect(seedOps(() => false).map((o) => (o.op === 'merge' ? o.id : ''))).toEqual(SEEDED_LISTS.map((l) => l.id));
    expect(seedOps((id) => id === 'todo')).toHaveLength(1);
  });
  it('clears out only what is long gone', () => {
    const old = T0 - 91 * DAY_MS;
    const list = (over: Partial<ListDoc>): ListDoc => ({ kind: 'groceries', title: 'x', emoji: 'x', pos: 'a0', ...over });
    const it2 = (listId: string, over: Partial<ItemDoc> = {}) => item('x', { listId, adds: { [ME]: { at: old - 5 } }, ...over });
    const got = selectPurge({
      lists: [
        { id: 'live', data: list({}) }, { id: 'gone', data: list({ deletedAt: old }) }, { id: 'recent', data: list({ deletedAt: T0 }) },
        { id: 'broken', data: { runId: null } as unknown as ListDoc }, { id: 'todo', data: list({ kind: 'todo' }) },
      ],
      items: [
        { id: 'i-live', data: it2('live') }, { id: 'i-gone', data: it2('gone') }, { id: 'i-cleared', data: it2('live', { clearedAt: old }) },
        { id: 'i-removed', data: it2('live', { deletedAt: old }) }, { id: 'i-new', data: it2('live', { deletedAt: T0 }) },
        { id: 'i-broken', data: { done: true } as unknown as ItemDoc }, { id: 'i-todo', data: it2('todo', { done: true, doneAt: old }) },
        { id: 'i-ticked', data: it2('live', { done: true, doneAt: old }) }, { id: 'locked', data: null },
      ],
      history: [
        { id: 'h-old', data: { kind: 'done', day: '2026-01-01' } as unknown as HistoryDoc },
        { id: 'h-buy', data: { kind: 'buy', title: 'a', norm: 'a', section: 'other' } },
      ],
      runs: [
        { id: 'r-old', data: { listId: 'live', by: ME, startedAt: T0 - 31 * DAY_MS, lastCallUntil: 0, pingSent: false } },
        { id: 'r-new', data: { listId: 'live', by: ME, startedAt: T0, lastCallUntil: 0, pingSent: false } },
      ],
    }, T0, TODAY).map((t) => t.id);
    expect(got.sort()).toEqual(['broken', 'gone', 'h-old', 'i-broken', 'i-cleared', 'i-gone', 'i-removed', 'i-todo', 'r-old']);
  });
  it('stops at the limit', () => {
    const items = Array.from({ length: 300 }, (_, i) => ({ id: `x${i}`, data: {} as ItemDoc }));
    expect(selectPurge({ lists: [], items, history: [], runs: [] }, T0, TODAY)).toHaveLength(200);
  });
  it('lets go of a big removed list only after its last row, so no row is ever left without one', () => {
    const later = T0 + 200 * DAY_MS;
    let lists = [{ id: 'L', data: { kind: 'groceries', title: 'x', emoji: 'x', pos: 'a', deletedAt: T0 } as ListDoc }];
    let items = Array.from({ length: 250 }, (_, i) => ({ id: `i${i}`, data: item(`t${i}`) }));
    const pass = (): void => {
      const gone = new Set(selectPurge({ lists, items, history: [], runs: [] }, later, TODAY).map((t) => t.id));
      lists = lists.filter((l) => !gone.has(l.id));
      items = items.filter((i) => !gone.has(i.id));
    };
    pass();
    expect([lists.length, items.length]).toEqual([1, 50]);
    pass();
    expect([lists.length, items.length]).toEqual([0, 0]);
  });
});
