import { describe, expect, it } from 'vitest';
import type { Doc } from '@/core/sdk';
import { completeRepeat } from './repeat';
import { editPatch, liveDocs, losingEdit, purgeable, removedRows } from './docs';
import { nameId } from './names';
import type { Removable } from './types';

const DAY = 86_400_000;
type Rec = Record<string, unknown>;

/** JSON merge patch, the platform's rule for db.merge. */
function mergePatch(target: unknown, patch: unknown): unknown {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) return patch;
  const out: Rec = typeof target === 'object' && target !== null && !Array.isArray(target) ? { ...(target as Rec) } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

/** The merged document after the patches arrive in the given order. */
function arrive(start: Rec | undefined, ...patches: unknown[]): Rec {
  return patches.reduce<unknown>(mergePatch, start) as Rec;
}

function doc<T>(id: string, data: T): Doc<T> {
  return { id, data } as Doc<T>;
}

describe('soft delete', () => {
  const docs = [
    doc<Removable & { n: string }>('a', { n: 'kept' }),
    doc<Removable & { n: string }>('b', { n: 'gone', deletedAt: 100 * DAY, deletedBy: 'A' }),
    doc<Removable & { n: string }>('c', { n: 'older', deletedAt: 90 * DAY }),
    doc<Removable & { n: string }>('d', { n: 'ancient', deletedAt: 5 * DAY }),
    doc('e', null as unknown as Removable & { n: string }),
  ];
  it('liveDocs drops removed and data-less documents', () => {
    expect(liveDocs(docs).map((d) => d.id)).toEqual(['a']);
  });
  it('the drawer is newest first, 30 days long, and counts down', () => {
    expect(removedRows(docs, 101.5 * DAY)).toEqual([
      { id: 'b', data: docs[1].data, deletedAt: 100 * DAY, deletedBy: 'A', daysLeft: 29 },
      { id: 'c', data: docs[2].data, deletedAt: 90 * DAY, daysLeft: 19 },
    ]);
    expect(removedRows(docs, 130 * DAY - 1).map((r) => [r.id, r.daysLeft])).toEqual([['b', 1]]);
    expect(removedRows(docs, 130 * DAY)).toEqual([]);
  });
  it('a clock slightly behind the server still shows a fresh removal', () => {
    expect(removedRows(docs, 100 * DAY - 500)[0]).toMatchObject({ id: 'b', daysLeft: 30 });
  });
  it('purges only past the threshold, oldest first, up to the limit', () => {
    expect(purgeable(docs, 190 * DAY + 1, 90, 50)).toEqual(['d', 'c', 'b']);
    expect(purgeable(docs, 190 * DAY + 1, 90, 1)).toEqual(['d']);
    expect(purgeable(docs, 180 * DAY, 90, 50)).toEqual(['d']);
  });
});

describe('editPatch', () => {
  it('records the text it replaced', () => {
    expect(editPatch({ title: 'Milk' }, 'title', 'Oat milk', 'A', 5)).toEqual({
      title: 'Oat milk', edits: { title: { A: { text: 'Oat milk', base: 'Milk', at: 5 } } }, editsSeen: { title: null },
    });
    expect(editPatch(undefined, 'title', 'x', 'A', 5)).toMatchObject({ edits: { title: { A: { base: null } } } });
  });
  it('does not track very long text', () => {
    const long = 'x'.repeat(2001);
    expect(editPatch({ title: 'Milk' }, 'title', long, 'A', 5)).toEqual({ title: long, edits: { title: null }, editsSeen: { title: null } });
  });
});

describe('losingEdit', () => {
  const start = { title: 'Milk' };
  const alex = editPatch(start, 'title', 'Oat milk', 'A', 10);
  const sam = editPatch(start, 'title', 'Milk (2 L)', 'S', 20);

  it('the worked case, in either arrival order', () => {
    const samLast = arrive(start, alex, sam);
    expect(samLast.title).toBe('Milk (2 L)');
    expect(losingEdit(samLast, 'title', 30)).toEqual({ text: 'Oat milk', by: 'A', at: 10 });
    const alexLast = arrive(start, sam, alex);
    expect(alexLast.title).toBe('Oat milk');
    expect(losingEdit(alexLast, 'title', 30)).toEqual({ text: 'Milk (2 L)', by: 'S', at: 20 });
  });
  it('restoring settles it, whoever taps', () => {
    for (const first of [[alex, sam], [sam, alex]]) {
      const merged = arrive(start, ...first);
      const lost = losingEdit(merged, 'title', 30);
      for (const by of ['A', 'S']) {
        const after = arrive(merged, editPatch(merged, 'title', lost?.text ?? '', by, 40));
        expect(after.title).toBe(lost?.text);
        expect(losingEdit(after, 'title', 50)).toBeNull();
      }
    }
  });
  it('dismissing settles it', () => {
    const merged = arrive(start, alex, sam);
    expect(losingEdit(arrive(merged, { edits: { title: { A: null } } }), 'title', 30)).toBeNull();
  });
  it('an edit made after seeing the other text is no clash', () => {
    const seen = arrive(start, alex);
    expect(losingEdit(arrive(seen, editPatch(seen, 'title', 'Milk (2 L)', 'S', 20)), 'title', 30)).toBeNull();
  });
  it('saving twice in a row after reading the partner\'s text is no clash', () => {
    const write = (doc: Rec, text: string, by: string, at: number) => arrive(doc, editPatch(doc, 'title', text, by, at));
    let doc = write(start, 'Oat milk', 'S', 10);
    for (const [text, by] of [['Oat milk 1 L', 'A'], ['Oat milk 2 L', 'A'], ['Oat milk, 2 L', 'A'], ['Soy', 'S'], ['Soy milk', 'S'], ['Tea', 'A']]) {
      doc = write(doc, text, by, 20);
      expect(losingEdit(doc, 'title', 30), text).toBeNull();
    }
    // Both wrote the same words apart; whoever goes on from there starts from them.
    const same = arrive(start, alex, editPatch(start, 'title', 'Oat milk', 'S', 20));
    expect(losingEdit(write(same, 'Oat milk!', 'A', 30), 'title', 40)).toBeNull();
  });
  it('several offline edits by one partner still clash with what the other wrote meanwhile', () => {
    const read = arrive(start, editPatch(start, 'title', 'Oat milk', 'S', 10));
    const first = editPatch(read, 'title', 'Oat milk 1 L', 'A', 20);
    const second = editPatch(arrive(read, first), 'title', 'Oat milk 2 L', 'A', 21);
    const other = editPatch(read, 'title', 'Soy milk', 'S', 22);
    expect(losingEdit(arrive(read, first, second, other), 'title', 30)).toMatchObject({ text: 'Oat milk 2 L', by: 'A' });
    expect(losingEdit(arrive(read, other, first, second), 'title', 30)).toMatchObject({ text: 'Soy milk', by: 'S' });
  });
  it('one author, same text, blank text or a third value give nothing', () => {
    expect(losingEdit(arrive(start, alex), 'title', 30)).toBeNull();
    expect(losingEdit(arrive(start, alex, editPatch(start, 'title', 'Oat milk', 'S', 20)), 'title', 30)).toBeNull();
    expect(losingEdit(arrive(start, editPatch(start, 'title', '  ', 'A', 10), sam), 'title', 30)).toBeNull();
    expect(losingEdit(arrive(start, alex, sam, { title: 'Else' }), 'title', 30)).toBeNull();
    expect(losingEdit({}, 'title', 30)).toBeNull();
  });
  it('fades a day after it was first seen, and a new edit starts over', () => {
    const merged = arrive(start, alex, sam, { editsSeen: { title: 100 } });
    expect(losingEdit(merged, 'title', 100 + DAY)).not.toBeNull();
    expect(losingEdit(merged, 'title', 101 + DAY)).toBeNull();
    expect((arrive(merged, editPatch(merged, 'title', 'Milk!', 'S', 200)).editsSeen as Rec).title).toBeUndefined();
  });
});

describe('two phones, both arrival orders', () => {
  const bothOrders = (start: Rec | undefined, a: unknown, b: unknown): Rec[] => [arrive(start, a, b), arrive(start, b, a)];

  it('twin adds become one row with both names on it', () => {
    expect(nameId('list', 'Milk')).toBe(nameId('list', ' milk '));
    const add = (by: string, at: number) => ({ name: 'milk', pos: 'a1', addedBy: { [by]: at }, qtyBy: { [by]: 2 }, deletedAt: null, deletedBy: null });
    for (const row of bothOrders(undefined, add('A', 1), add('S', 2))) {
      expect(row).toEqual({ name: 'milk', pos: 'a1', addedBy: { A: 1, S: 2 }, qtyBy: { A: 2, S: 2 } });
    }
  });
  it('twin completions share one id and keep both', () => {
    const rule = { mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-14' } as const;
    const a = completeRepeat({ ...rule, weekdays: [4] }, '2027-01-14', '2027-01-14');
    const b = completeRepeat({ ...rule, weekdays: [4] }, '2027-01-14', '2027-01-15');
    expect(a.cycle).toBe(b.cycle);
    const done = (by: string, at: number) => ({ cycle: a.cycle, by: { [by]: { at } } });
    for (const row of bothOrders(undefined, done('A', 1), done('S', 2))) expect(row).toEqual({ cycle: a.cycle, by: { A: { at: 1 }, S: { at: 2 } } });
  });
  it('a removal beats an edit but keeps its text, and restore brings the row back', () => {
    const start = { title: 'Milk' };
    for (const row of bothOrders(start, { deletedAt: 5, deletedBy: 'A' }, editPatch(start, 'title', 'Oat milk', 'S', 6))) {
      expect(liveDocs([doc('x', row as Removable)])).toEqual([]);
      expect(removedRows([doc('x', row as Removable)], 10)[0].data).toMatchObject({ title: 'Oat milk' });
      const back = arrive(row, { deletedAt: null, deletedBy: null });
      expect(liveDocs([doc('x', back as Removable)])).toHaveLength(1);
      expect(back).toMatchObject({ title: 'Oat milk' });
    }
  });
});
