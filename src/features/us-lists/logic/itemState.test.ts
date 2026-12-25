import { describe, expect, it } from 'vitest';
import type { ItemDoc } from '../types';
import { basketRows, inBasket, isOpen, itemView, lastPos, qtyLabel, sortRows, toItemRows } from './itemState';
import { ME, T0, YOU, item, row } from './testkit';

describe('itemView', () => {
  it('ignores malformed documents', () => {
    expect(itemView(undefined)).toBeNull();
    expect(itemView({ pos: 'a0' } as unknown as ItemDoc)).toBeNull();
    expect(itemView(item('milk', { adds: {} }))).toBeNull();
    expect(itemView(item('milk', { adds: { [ME]: { at: 'x' as unknown as number } } }))).toBeNull();
    expect(toItemRows([{ id: 'x', data: {} as ItemDoc, pending: false, rev: 1, private: false }])).toEqual([]);
  });

  it('starts a new cycle after a clear', () => {
    const swept = item('milk', { done: true, doneAt: T0 + 5, clearedAt: T0 + 10 });
    expect(itemView(swept)).toMatchObject({ visible: false, cleared: true });
    const again = { ...swept, done: false, adds: { ...swept.adds, [YOU]: { at: T0 + 20 } } };
    expect(itemView(again)).toMatchObject({ visible: true, adders: [YOU], paws: [YOU], twin: false });
  });

  it('keeps a re-added row visible when an older offline clear arrives late', () => {
    expect(itemView(item('milk', { adds: { [ME]: { at: T0 + 50 } }, clearedAt: T0 + 40 }))?.visible).toBe(true);
    expect(itemView(item('milk', { adds: { [ME]: { at: T0 + 50 } }, deletedAt: T0 + 40 }))?.visible).toBe(true);
  });

  it('hides removed rows', () => {
    expect(itemView(item('milk', { deletedAt: T0 }))).toMatchObject({ visible: false, removed: true });
  });

  it('sees twins, forgets them after a tick, and restores them on un-tick', () => {
    const both = item('milk', { adds: { [YOU]: { at: T0 + 1 }, [ME]: { at: T0 } } });
    expect(itemView(both)).toMatchObject({ twin: true, paws: [ME, YOU], adders: [ME, YOU] });
    const ticked = { ...both, done: true, doneAt: T0 + 5 };
    expect(itemView(ticked)).toMatchObject({ twin: false, paws: [YOU] });
    expect(itemView({ ...ticked, done: false, doneAt: null })?.twin).toBe(true);
  });

  it('shows only the fresh adder when a row returns from the basket', () => {
    const back = item('milk', { adds: { [ME]: { at: T0 }, [YOU]: { at: T0 + 9 } }, done: false, doneAt: T0 + 5 });
    expect(itemView(back)).toMatchObject({ paws: [YOU], twin: false, adders: [ME, YOU] });
  });

  it('sums quantities: 2 + 3, bare + 2, bare + bare, and the stepper', () => {
    const q = (a?: number, b?: number, adj?: number) =>
      itemView(item('lemons', { adds: { [ME]: { at: T0, qty: a ?? null }, [YOU]: { at: T0 + 1, qty: b ?? null } }, adj }))?.qty;
    expect(q(2, 3)).toBe(5);
    expect(q(undefined, 2)).toBe(2);
    expect(q()).toBeUndefined();
    expect(q(undefined, undefined, 2)).toBe(3);
    expect(q(2, 3, -9)).toBe(1);
  });

  it('labels quantities', () => {
    expect(qtyLabel({ qty: 2 })).toBe('×2');
    expect(qtyLabel({ qty: 0.5, unit: 'kg' })).toBe('0.5 kg');
    expect(qtyLabel({})).toBe('');
  });
});

describe('ordering', () => {
  it('sorts by position, then id, and finds the last key', () => {
    const rows = [row('b', 'x', { pos: 'a1' }), row('a', 'y', { pos: 'a1' }), row('c', 'z', { pos: 'a0' })];
    expect(sortRows(rows).map((r) => r.id)).toEqual(['c', 'a', 'b']);
    expect(lastPos(rows)).toBe('a1');
    expect(lastPos([])).toBeNull();
  });
  it('separates open rows from the basket, newest tick first', () => {
    const rows = [row('a', 'a', { done: true, doneAt: 1 }), row('b', 'b', { done: true, doneAt: 9 }), row('c', 'c')];
    expect(basketRows(rows).map((r) => r.id)).toEqual(['b', 'a']);
    expect(rows.filter(isOpen).map((r) => r.id)).toEqual(['c']);
    expect(rows.filter(inBasket)).toHaveLength(2);
  });
});
