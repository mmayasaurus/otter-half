import { describe, expect, it } from 'vitest';
import { nameId } from '@/kits/us-plan-kit';
import { COLL } from '../constants';
import type { ItemDoc } from '../types';
import { planAdd, planGroceryRename, routeByHint } from './add';
import { itemView, sortRows } from './itemState';
import { scaleFresh } from './packing';
import { ME, Store, T0, TODAY, YOU } from './testkit';

const id = (t: string) => nameId('L', t);

describe('adding groceries', () => {
  it('creates rows in their sections with quantities, in typed order', () => {
    const s = new Store();
    const plan = s.add(ME, T0, [{ title: 'oat milk' }, { title: 'lemons', qty: 2 }, { title: 'rice' }, { title: 'butter' }]);
    expect(plan.outcomes.map((o) => o.feedback)).toEqual(['new', 'new', 'new', 'new']);
    const by = Object.fromEntries(s.rows().map((r) => [r.data.title, r]));
    expect([by['oat milk'].data.section, by.lemons.data.section, by.rice.data.section]).toEqual(['dairy', 'produce', 'pantry']);
    expect(by.lemons.view.qty).toBe(2);
    expect(by.butter.data.pos > by['oat milk'].data.pos).toBe(true);
  });

  it('lands two phones on one row: a twin add', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'Lemons' }]);
    expect(s.add(YOU, T0 + 5, [{ title: 'lemon' }]).outcomes[0].feedback).toBe('twin');
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0].view).toMatchObject({ twin: true, paws: [ME, YOU] });
  });

  it('converges when both adds were made offline, in either order', () => {
    const a = planAdd([{ title: 'lemons', qty: 2 }], new Store().ctx(ME, T0)).ops;
    const b = planAdd([{ title: 'Lemon', qty: 3 }], new Store().ctx(YOU, T0 + 1)).ops;
    for (const order of [[a, b], [b, a]]) {
      const s = new Store();
      order.forEach((ops) => s.apply(ops));
      expect(s.rows()).toHaveLength(1);
      expect(s.rows()[0].view).toMatchObject({ twin: true, qty: 5 });
    }
  });

  it('says "already" for a bare repeat and bumps my own number for a typed one', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'eggs', qty: 6 }]);
    const again = s.add(ME, T0 + 1, [{ title: 'eggs' }]);
    expect(again.ops).toEqual([]);
    expect(again.outcomes[0].feedback).toBe('already');
    expect(s.add(ME, T0 + 2, [{ title: 'eggs', qty: 6 }]).outcomes[0].feedback).toBe('bumped');
    expect(s.rows()[0].view.qty).toBe(12);
  });

  it('brings a ticked row back', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'milk' }]);
    s.apply([{ op: 'merge', coll: COLL.items, id: id('milk'), patch: { done: true, doneAt: T0 + 5, doneBy: ME } }]);
    expect(s.add(YOU, T0 + 9, [{ title: 'milk' }]).outcomes[0].feedback).toBe('returned');
    expect(s.rows()[0]).toMatchObject({ data: { done: false }, view: { paws: [YOU] } });
  });

  it('starts fresh after a clear or a removal, keeping the note but not old numbers', () => {
    for (const gone of [{ clearedAt: T0 + 5 }, { deletedAt: T0 + 5, deletedBy: YOU }] as Record<string, number | string>[]) {
      const s = new Store();
      s.add(YOU, T0, [{ title: 'coffee', qty: 4, note: 'the barista one' }]);
      s.apply([{ op: 'merge', coll: COLL.items, id: id('coffee'), patch: gone }]);
      expect(s.rows()[0].view.visible).toBe(false);
      s.add(ME, T0 + 10, [{ title: 'coffee' }]);
      expect(s.rows()[0]).toMatchObject({ data: { note: 'the barista one' }, view: { visible: true, adders: [ME], twin: false } });
      expect(s.rows()[0].view.qty).toBeUndefined();
    }
  });

  it('stays visible even when this phone\'s clock is behind the clear', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'milk' }]);
    s.apply([{ op: 'merge', coll: COLL.items, id: id('milk'), patch: { clearedAt: T0 + 500 } }]);
    s.add(ME, T0 + 100, [{ title: 'milk' }]);
    expect(s.rows()[0].view.visible).toBe(true);
  });

  it('uses a remembered section for a known name on a shared list, and the row\'s own on a private one', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'tahini paste thing' }], 'groceries', { sectionFor: () => 'other' });
    s.apply([{ op: 'merge', coll: COLL.items, id: id('tahini paste thing'), patch: { clearedAt: T0 + 1 } }]);
    const shared = planAdd([{ title: 'tahini paste thing' }], s.ctx(ME, T0 + 2, 'groceries', { sectionFor: () => 'pantry' }));
    expect(shared.ops[0]).toMatchObject({ patch: { section: 'pantry' } });
    const mine = planAdd([{ title: 'tahini paste thing' }], s.ctx(ME, T0 + 2, 'groceries', { sectionFor: () => 'pantry', isPrivate: true }));
    expect(mine.ops[0]).toMatchObject({ patch: { section: 'other' } });
  });

  it('merges a name typed twice in one go, skips blanks, cuts long titles', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'milk' }, { title: ' ' }, { title: 'Milk', qty: 2 }, { title: 'x'.repeat(200) }]);
    expect(s.rows()).toHaveLength(2);
    expect(s.rows().find((r) => r.data.title === 'milk')?.view.qty).toBe(2);
    expect(s.rows().find((r) => r.data.title !== 'milk')?.data.title).toHaveLength(80);
  });

  it('creates private documents on a private list', () => {
    const plan = planAdd([{ title: 'ring box' }], new Store().ctx(ME, T0, 'groceries', { isPrivate: true }));
    expect(plan.ops[0]).toMatchObject({ opts: { private: true } });
  });
});

describe('notes and names', () => {
  it('keeps a note typed onto something already listed', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'milk' }]);
    expect(s.add(ME, T0 + 1, [{ title: 'milk', note: 'the barista one' }]).outcomes[0].feedback).toBe('noted');
    expect(s.rows()[0].data.note).toBe('the barista one');
    expect(s.add(YOU, T0 + 2, [{ title: 'milk', note: 'two if on offer' }]).outcomes[0].feedback).toBe('twin');
    expect(s.rows()[0].data.note).toBe('the barista one · two if on offer');
    expect(s.add(ME, T0 + 3, [{ title: 'milk', note: 'The Barista one' }]).outcomes[0].feedback).toBe('already');
    s.apply([{ op: 'merge', coll: COLL.items, id: id('milk'), patch: { done: true, doneAt: T0 + 5, doneBy: ME } }]);
    s.add(ME, T0 + 6, [{ title: 'milk', note: 'cold' }]);
    expect(s.rows()[0].data.note).toBe('the barista one · two if on offer · cold');
  });

  it('never cuts a note to fit another in', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'milk', note: 'x'.repeat(270) }]);
    s.add(YOU, T0 + 1, [{ title: 'milk', note: 'something longer than that' }]);
    expect(s.rows()[0].data.note).toBe('x'.repeat(270));
  });

  it('takes a name without a single letter, once', () => {
    const s = new Store();
    expect(s.add(ME, T0, [{ title: '🍕' }]).outcomes).toHaveLength(1);
    expect(s.add(YOU, T0 + 1, [{ title: ' 🍕 ' }]).outcomes[0].feedback).toBe('twin');
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0].data).toMatchObject({ title: '🍕', norm: '🍕' });
    expect(s.add(ME, T0 + 2, [{ title: '\u200b' }, { title: '\u00a0 ' }]).outcomes).toEqual([]);
  });
});

describe('adding elsewhere', () => {
  it('allows duplicates on checklists and keeps the order', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'check oven' }, { title: 'lights' }, { title: 'check oven' }], 'checklist');
    expect(sortRows(s.rows()).map((r) => r.data.title)).toEqual(['check oven', 'lights', 'check oven']);
  });

  it('gives a repeating to-do its first day', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'bins', repeat: { mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: TODAY }, who: YOU }], 'todo');
    expect(s.rows()[0].data).toMatchObject({ who: YOU, due: '2027-01-21' }); // the Thursday after that Friday
  });

  it('puts packing rows in the visible pane unless told otherwise, and counts countables', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'socks' }, { title: 'charger', who: 'both' }], 'packing', {
      col: ME, nights: 4, countableRate: (n) => (n === 'sock' ? 1 : undefined), scaleFresh,
    });
    const by = Object.fromEntries(s.rows().map((r) => [r.data.title, r]));
    expect(by.socks).toMatchObject({ data: { col: ME, perNight: true }, view: { qty: 5 } });
    expect(by.charger.data).toMatchObject({ col: 'both', perNight: false });
  });
});

describe('list hints', () => {
  const lists = [{ id: 'g', title: 'Groceries' }, { id: 't', title: 'To-dos' }, { id: 't2', title: 'Trip' }];
  it('routes one clear match and leaves the rest', () => {
    const routed = routeByHint([{ listHint: 'gro', n: 1 }, { listHint: 't', n: 2 }, { n: 3 }], 't', lists);
    expect(routed.get('g')).toHaveLength(1);
    expect(routed.get('t')).toHaveLength(2); // 't' matches two lists, so it stays here
  });
});

describe('renaming a grocery row', () => {
  it('moves the row, keeping its place, note and number', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'lemons', qty: 2, note: 'unwaxed' }]);
    const before = s.rows()[0].data.pos;
    const plan = planGroceryRename(id('lemons'), 'limes', s.ctx(ME, T0 + 5))!;
    s.apply(plan.ops);
    const live = s.rows().filter((r) => r.view.visible);
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({ data: { title: 'limes', note: 'unwaxed', pos: before }, view: { qty: 2 } });
    expect(s.get<ItemDoc>(COLL.items, id('lemons'))).toMatchObject({ movedTo: id('limes') });
  });

  it('merges into a row that is already open', () => {
    const s = new Store();
    s.add(YOU, T0, [{ title: 'limes', qty: 1 }]);
    s.add(ME, T0 + 1, [{ title: 'lemons', qty: 2 }]);
    const plan = planGroceryRename(id('lemons'), 'Limes', s.ctx(ME, T0 + 5))!;
    expect(plan.mergedInto).toBe(true);
    s.apply(plan.ops);
    const live = s.rows().filter((r) => r.view.visible);
    expect(live).toHaveLength(1);
    expect(live[0].view.qty).toBe(3);
  });

  it('only rewrites the title when the name means the same', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'lemon' }]);
    const plan = planGroceryRename(id('lemon'), 'Lemons', s.ctx(ME, T0 + 5))!;
    expect(plan).toMatchObject({ moved: false, ops: [{ patch: { title: 'Lemons' } }] });
    expect(planGroceryRename(id('lemon'), '   ', s.ctx(ME, T0 + 5))).toBeNull();
    expect(itemView(s.get<ItemDoc>(COLL.items, id('lemon')))?.visible).toBe(true);
  });

  it('re-sorts a row that had no section', () => {
    const s = new Store();
    s.add(ME, T0, [{ title: 'zzgarlc' }]);
    expect(s.rows()[0].data.section).toBe('other');
    s.apply(planGroceryRename(id('zzgarlc'), 'garlic', s.ctx(ME, T0 + 5))!.ops);
    expect(s.rows().find((r) => r.view.visible)?.data.section).toBe('produce');
  });
});
