import { describe, expect, it } from 'vitest';
import type { BatchOp } from '@/core/sdk';
import type { Page, PageRow, ReplyRow, ShownRow } from '../types';
import { RECONCILE_AGE_MS, SHOWN, buildShown, mayTellAboutPage, planDelete, planEdit, planShow, planTakeBack, reconcile } from './show';

const page: Page = {
  v: 1, kind: 'prompt', day: '2026-12-25', at: 111, promptId: 'lift-worked', shelf: 'lift', ask: 'What worked?', lines: ['The boiler'],
  body: 'More', tags: ['secret tag'], careId: 'care1', editedAt: 5, quiet: true, kept: [{ kind: 'line', text: 'kept words', at: 1 }],
};
const reply = (id: string, target: string, at = 0): ReplyRow => ({ id, v: 1, target, from: 'm_b', kind: 'line', text: `text ${id}`, at });
const opened = (ops: BatchOp[]): BatchOp[] => ops.filter((o) => o.op !== 'del' && !(o.op !== 'inc' && o.opts?.private));

describe('the shown copy', () => {
  it('holds only what the partner may see', () => {
    const copy = buildShown(page, 'p1', 'm_a', 999);
    expect(copy).toEqual({ v: 1, by: 'm_a', kind: 'prompt', day: '2026-12-25', promptId: 'lift-worked', ask: 'What worked?', lines: ['The boiler'], body: 'More', shownAt: 999 });
    const text = JSON.stringify(copy);
    for (const word of ['secret tag', 'care1', 'kept words', '111', 'editedAt', 'quiet']) expect(text).not.toContain(word);
  });
  it('drops fields a future page may carry', () => {
    expect(Object.keys(buildShown({ ...page, mood: 'x' } as Page, 'p1', 'm_a', 1))).not.toContain('mood');
  });
  it('is the only document of a show that is not private', () => {
    const ops = planShow(page, 'p1', 'm_a', 999);
    expect(opened(ops).map((o) => o.coll)).toEqual([SHOWN]);
    expect(ops).toHaveLength(2);
  });
  it('follows an edit only while it exists', () => {
    expect(planEdit(page, 'p1', 'm_a').map((o) => o.coll)).toEqual(['pet-journal.pages.2026-12']);
    const ops = planEdit({ ...page, shownAt: 42, lines: ['New'] }, 'p1', 'm_a');
    expect(ops[1]).toMatchObject({ op: 'set', coll: SHOWN, data: { shownAt: 42, lines: ['New'] } });
    expect(JSON.stringify(ops[0])).not.toContain('pending');
  });
});

describe('taking back and letting go', () => {
  it('deletes the copy, folds the replies in, and opens nothing', () => {
    const ops = planTakeBack({ ...page, shownAt: 9 }, 'p1', [reply('p1.line', 'p1', 7), reply('p2.line', 'p2')]);
    expect(opened(ops)).toEqual([]);
    expect(ops[0]).toMatchObject({ op: 'merge', patch: { shownAt: null, kept: [{ text: 'kept words' }, { text: 'text p1.line' }] }, opts: { private: true } });
    expect(ops.slice(1).map((o) => (o as { id: string }).id)).toEqual(['p1', 'p1.line']);
  });
  it('a deleted page leaves nothing behind', () => {
    expect(planDelete({ ...page, shownAt: 9 }, 'p1', [reply('p1.line', 'p1')]).map((o) => [o.op, o.coll])).toEqual([
      ['del', 'pet-journal.pages.2026-12'], ['del', SHOWN], ['del', 'pet-journal.replies'],
    ]);
    expect(planDelete(page, 'p1', [])).toHaveLength(1);
  });
});

describe('reconcile', () => {
  const now = 100 + RECONCILE_AGE_MS * 2;
  const row = (id: string, shownAt?: number, pending = false): PageRow => ({ ...page, kept: undefined, ...(shownAt ? { shownAt } : {}), id, pending });
  const copy = (id: string, over: Partial<ShownRow> = {}): ShownRow => ({ ...buildShown(page, id, 'm_a', 100), id, pending: false, ...over });
  const run = (over: Partial<Parameters<typeof reconcile>[0]>) => reconcile({ me: 'm_a', pages: [], shown: [], replies: [], openSets: [], now, ...over });

  it('leaves a healthy pair alone', () => {
    expect(run({ pages: [row('p1', 100)], shown: [copy('p1')], replies: [reply('p1.line', 'p1')] })).toEqual({ ops: [], clear: [] });
  });
  it('removes a copy whose page is gone or private', () => {
    for (const pages of [[], [row('p1')]]) {
      const r = run({ pages, shown: [copy('p1')], replies: [reply('p1.line', 'p1')] });
      expect(r.ops.map((o) => [o.op, (o as { id: string }).id])).toEqual([['del', 'p1'], ['del', 'p1.line']]);
      expect(r.clear).toContain('pet-journal:page:p1');
    }
  });
  it('sets a page back to private when its copy is gone, and never makes a copy', () => {
    const r = run({ pages: [row('p1', 100)] });
    expect(r.ops).toHaveLength(1);
    expect(r.ops[0]).toMatchObject({ op: 'merge', patch: { shownAt: null }, opts: { private: true } });
  });
  it('only ever takes visibility away', () => {
    const r = run({ pages: [row('p1', 100), row('p2')], shown: [copy('p2'), copy('p3')], replies: [reply('p9.line', 'p9')] });
    expect(opened(r.ops)).toEqual([]);
    expect(r.ops.length).toBeGreaterThan(3);
  });
  it('drops replies to things that no longer exist, not those on an open set', () => {
    const r = run({ replies: [reply('a', 'gone'), reply('b', '2026-W52.m_a')], openSets: ['2026-W52.m_a'] });
    expect(r.ops.map((o) => (o as { id: string }).id)).toEqual(['a']);
  });
  it('waits for writes on their way, and leaves the partner’s copies to the partner', () => {
    expect(run({ shown: [copy('p1', { pending: true }), copy('p2', { shownAt: now - 1000 }), copy('p3', { by: 'm_b' })], pages: [row('p4', now - 1000), row('p5', 100, true)] }).ops).toEqual([]);
  });
});

it('tells about three pages a day at most', () => {
  const copy = (id: string, by: string, shownAt: number): ShownRow => ({ ...buildShown(page, id, by, shownAt), id, pending: false });
  const today = (at: number): boolean => at >= 100;
  const shown = [copy('1', 'm_a', 100), copy('2', 'm_a', 101), copy('3', 'm_b', 101), copy('4', 'm_a', 5)];
  expect(mayTellAboutPage(shown, 'm_a', 'new', today)).toBe(true);
  expect(mayTellAboutPage([...shown, copy('5', 'm_a', 102)], 'm_a', 'new', today)).toBe(false);
  expect(mayTellAboutPage([...shown, copy('5', 'm_a', 102)], 'm_a', '5', today)).toBe(true);
});
