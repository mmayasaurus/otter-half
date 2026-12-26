import { describe, expect, it } from 'vitest';
import { nameId } from '@/kits/us-plan-kit';
import { COLL } from '../constants';
import type { ItemDoc } from '../types';
import { planGroceryRename, planSetUnit } from './add';
import { amountsLabel, stepOf, sumAmounts, withDelta } from './amounts';
import { itemView, qtyLabel } from './itemState';
import { ME, Store, T0, YOU } from './testkit';

const label = (s: Store): string => s.rows().filter((r) => r.view.visible).map((r) => qtyLabel(r.view)).join('|');

describe('amounts', () => {
  it('adds what measures the same and keeps the rest apart', () => {
    expect(sumAmounts([{ qty: 500, unit: 'g' }, { qty: 1, unit: 'kg' }])).toEqual([{ qty: 1.5, unit: 'kg' }]);
    expect(sumAmounts([{ qty: 0.1, unit: 'kg' }, { qty: 200, unit: 'g' }])).toEqual([{ qty: 300, unit: 'g' }]);
    expect(sumAmounts([{ qty: 0.1, unit: 'kg' }, { qty: 0.2, unit: 'kg' }])).toEqual([{ qty: 0.3, unit: 'kg' }]);
    expect(sumAmounts([{ qty: 1, unit: 'l' }, { qty: 250, unit: 'ml' }])).toEqual([{ qty: 1.25, unit: 'l' }]);
    expect(sumAmounts([{ qty: 1, unit: 'bag' }, { qty: 2, unit: 'Bags' }])).toEqual([{ qty: 3, unit: 'bag' }]);
    expect(sumAmounts([{ qty: 1, unit: 'box' }, { qty: 2, unit: 'boxes' }])).toEqual([{ qty: 3, unit: 'box' }]);
    expect(sumAmounts([{ qty: 2 }, { qty: 1, unit: 'bag' }, { qty: 3 }])).toEqual([{ qty: 5 }, { qty: 1, unit: 'bag' }]);
    expect(sumAmounts([{ qty: 1, unit: 'constructor' }])).toEqual([{ qty: 1, unit: 'constructor' }]);
  });
  it('reads well', () => {
    expect(amountsLabel([])).toBe('');
    expect(amountsLabel([{ qty: 2 }])).toBe('×2');
    expect(amountsLabel([{ qty: 0.5, unit: 'kg' }])).toBe('0.5 kg');
    expect(amountsLabel([{ qty: 2 }, { qty: 1, unit: 'bag' }])).toBe('2 + 1 bag');
    expect(amountsLabel([{ qty: 3, unit: 'loaf' }])).toBe('3 loaves');
  });
  it('steps by ones for things and by sensible jumps for weights, and stops at the bottom', () => {
    expect([stepOf({ qty: 2 }, -1), stepOf({ qty: 1 }, -1), stepOf({ qty: 0.5 }, -1)]).toEqual([-1, 0, 0]);
    expect([stepOf({ qty: 500, unit: 'g' }, 1), stepOf({ qty: 500, unit: 'g' }, -1)]).toEqual([100, -50]);
    expect([stepOf({ qty: 1, unit: 'kg' }, 1), stepOf({ qty: 1, unit: 'kg' }, -1)]).toEqual([500, -100]);
    expect([stepOf({ qty: 10, unit: 'g' }, -1), stepOf({ qty: 1, unit: 'pack' }, -1)]).toEqual([0, 0]);
    expect(withDelta({ qty: 0.5, unit: 'kg' }, 0)).toEqual({ qty: 0.5, unit: 'kg' });
    expect(withDelta({ qty: 0.5, unit: 'kg' }, 100)).toEqual({ qty: 0.6, unit: 'kg' });
    expect(withDelta({ qty: 2 }, -9)).toEqual({ qty: 1 }); // two phones tapping "less" at once
  });
});

describe('quantities on a row', () => {
  it('shows what was typed, below one too', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'flour', qty: 0.5, unit: 'kg' }]);
    expect(label(s)).toBe('0.5 kg');
  });
  it('adds up what two people typed, whichever units they think in', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'flour', qty: 500, unit: 'g' }]);
    s.add(YOU, T0 + 1, [{ title: 'flour', qty: 1, unit: 'kg' }]);
    expect(label(s)).toBe('1.5 kg');
    s.apply([{ op: 'inc', coll: COLL.items, id: nameId('L', 'flour'), field: 'adj', by: stepOf({ qty: 1.5, unit: 'kg' }, 1) }]);
    expect(label(s)).toBe('2 kg');
  });
  it('adds up what one person typed twice', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'flour', qty: 500, unit: 'g' }, { title: 'flour', qty: 1, unit: 'kg' }]);
    expect(label(s)).toBe('1.5 kg');
    s.add(ME, T0 + 1, [{ title: 'flour', qty: 2 }]);
    s.add(ME, T0 + 2, [{ title: 'flour', qty: 1 }]);
    expect(label(s)).toBe('1.5 kg + 3');
  });
  it('keeps two lemons and a bag of lemons apart, through a rename and a new cycle', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'lemons', qty: 2 }]);
    s.add(YOU, T0 + 1, [{ title: 'lemons', qty: 1, unit: 'bag' }]);
    expect(label(s)).toBe('2 + 1 bag');
    s.apply(planGroceryRename(nameId('L', 'lemons'), 'limes', s.ctx(ME, T0 + 5))!.ops);
    expect(label(s)).toBe('2 + 1 bag');
    s.apply([{ op: 'merge', coll: COLL.items, id: nameId('L', 'limes'), patch: { clearedAt: T0 + 9 } }]);
    s.add(ME, T0 + 10, [{ title: 'limes' }]);
    expect(label(s)).toBe('');
  });
});

describe('the unit field', () => {
  const change = (s: Store, unit: string): void => s.apply(planSetUnit(s.rows()[0], unit));
  it('belongs to the row, whoever added it and whoever types it', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'lemons' }]);
    change(s, 'bag'); // typed by the partner: nothing in the plan depends on who that is
    expect(label(s)).toBe('1 bag');
    change(s, '');
    expect(label(s)).toBe('');
  });
  it('renames the unit of the whole amount and leaves the number alone', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'lemons', qty: 2 }]);
    s.add(YOU, T0 + 1, [{ title: 'lemons', qty: 3 }]);
    s.apply([{ op: 'inc', coll: COLL.items, id: nameId('L', 'lemons'), field: 'adj', by: 1 }]);
    change(s, 'bag');
    expect(label(s)).toBe('6 bags');
    expect(s.rows()[0].view.adders).toEqual([ME, YOU]);
    change(s, '');
    expect(label(s)).toBe('×6');
  });
  it('touches only the first of two amounts', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'lemons', qty: 2 }]);
    s.add(YOU, T0 + 1, [{ title: 'lemons', qty: 1, unit: 'bag' }]);
    change(s, 'net');
    expect(label(s)).toBe('2 net + 1 bag');
    expect(planSetUnit(s.rows()[0], ' net ')).toEqual([]);
  });
  it('survives odd stamps', () => {
    const doc = { listId: 'L', title: 'x', norm: 'x', pos: 'a0', done: false, adds: { [ME]: { at: T0, qty: 'many', more: [null, { qty: NaN }] } } } as unknown as ItemDoc;
    expect(itemView(doc)).toMatchObject({ visible: true, qty: undefined });
  });
});
