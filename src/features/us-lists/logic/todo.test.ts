import { describe, expect, it } from 'vitest';
import type { RepeatRule } from '@/kits/us-plan-kit';
import { COLL } from '../constants';
import type { DoneDoc, ItemDoc } from '../types';
import { doerOf, doneBlock, dueLabel, groupTodos, movePatch, planComplete, planUndoComplete, todayStrip } from './todo';
import { ME, Store, T0, TODAY, YOU, item, row } from './testkit';

const thu: RepeatRule = { mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-07' };
const sheets: RepeatRule = { mode: 'after-done', every: 2, unit: 'week' };

function setup(over: Partial<ItemDoc>) {
  const s = new Store();
  s.docs.set(`${COLL.items}/i1`, item('bins', over));
  const get = () => s.get<ItemDoc>(COLL.items, 'i1')!;
  const history = (id: string) => s.get<DoneDoc>(COLL.history, id);
  return { s, get, history };
}

describe('groups and labels', () => {
  it('sorts by due, then time, then place', () => {
    const rows = [
      row('w', 'whenever'), row('n2', 'late', { due: '2027-01-14' }), row('n1', 'today 9', { due: TODAY, time: '09:00' }),
      row('n0', 'today', { due: TODAY }), row('s', 'soon', { due: '2027-01-22' }), row('l', 'later', { due: '2027-01-23' }),
      row('x', 'done', { done: true, doneAt: T0 }),
    ];
    const g = groupTodos(rows, TODAY);
    expect(g.now.map((r) => r.id)).toEqual(['n2', 'n1', 'n0']);
    expect([g.soon[0].id, g.whenever[0].id, g.later[0].id]).toEqual(['s', 'w', 'l']);
  });
  it('never scolds about a past day', () => {
    expect(dueLabel('2027-01-14', TODAY)).toEqual({ text: 'from Thu', past: true });
    expect(dueLabel('2026-12-01', TODAY)).toEqual({ text: 'from 1 Dec', past: true });
    expect(dueLabel(TODAY, TODAY).text).toBe('today');
    expect(dueLabel('2027-01-16', TODAY).text).toBe('tomorrow');
    expect(dueLabel('2027-01-18', TODAY).text).toBe('Mon');
    expect(dueLabel('2027-02-12', TODAY).text).toBe('12 Feb');
  });
  it('shows today\'s things that are mine, ours or anyone\'s, never the partner\'s', () => {
    const rows = [
      row('a', 'a', { due: TODAY, who: ME }), row('b', 'b', { due: TODAY, who: 'both' }), row('c', 'c', { due: '2027-01-10' }),
      row('d', 'd', { due: TODAY, who: YOU }), row('e', 'e', { due: '2027-01-16' }), row('f', 'f'),
    ];
    expect(todayStrip(rows, ME, TODAY).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });
});

it('puts today in one order, whatever order it arrives in', () => {
  const at = (id: string, time?: string) => row(id, id, { due: TODAY, time, pos: 'a0' });
  const [two, nine, eleven, any] = [at('two', '14:00'), at('nine', '09:00'), at('eleven', '11:00'), at('any')];
  const shuffle = (rest: typeof two[]): typeof two[][] => (rest.length ? rest.flatMap((r, i) => shuffle(rest.filter((_, j) => j !== i)).map((o) => [r, ...o])) : [[]]);
  for (const order of shuffle([two, nine, eleven, any])) {
    expect(todayStrip(order, ME, TODAY).map((r) => r.id)).toEqual(['nine', 'eleven', 'two', 'any']);
  }
});

describe('completing', () => {
  it('counts a turn moved by hand as the turn it was', () => {
    const { s, get, history } = setup({ repeat: thu, due: '2027-01-14' });
    const first = planComplete('i1', get(), ME, T0, '2027-01-14');
    s.apply(first.ops);
    expect(get().due).toBe('2027-01-21');
    // The next one is wanted a day early, and is done that day.
    s.apply([{ op: 'merge', coll: COLL.items, id: 'i1', patch: movePatch(get(), '2027-01-20') }]);
    const second = planComplete('i1', get(), YOU, T0 + 1, '2027-01-20');
    s.apply(second.ops);
    expect(second.doneId).not.toBe(first.doneId);
    expect(doerOf(history(first.doneId)!)).toEqual({ by: ME, at: T0 });
    expect(get().due).toBe('2027-01-28'); // not the 21st, which has just been done
    expect(get().turn).toBeUndefined();
    s.apply(planUndoComplete(second.doneId, history(second.doneId)!, get(), T0 + 2));
    expect(get()).toMatchObject({ due: '2027-01-20', turn: '2027-01-21' });
  });

  it('remembers the turn through several moves and forgets it when it is put back', () => {
    const once = { ...item('bins', { repeat: thu, due: '2027-01-21' }), ...movePatch({ repeat: thu, due: '2027-01-21' }, '2027-01-22') };
    expect(movePatch(once, '2027-01-23')).toEqual({ due: '2027-01-23', turn: '2027-01-21' });
    expect(movePatch(once, '2027-01-21')).toEqual({ due: '2027-01-21', turn: null });
    expect(movePatch(item('post', { due: TODAY }), '2027-01-21')).toEqual({ due: '2027-01-21', turn: null });
  });

  it('ticks a one-off and undoes it', () => {
    const { s, get, history } = setup({});
    const plan = planComplete('i1', get(), ME, T0 + 9, TODAY);
    s.apply(plan.ops);
    expect(plan.doneId).toBe('d.i1.once');
    expect(get()).toMatchObject({ done: true, doneBy: ME });
    s.apply(planUndoComplete(plan.doneId, history(plan.doneId)!, get(), T0 + 10));
    expect(get().done).toBe(false);
    expect(history(plan.doneId)?.undoneAt).toBe(T0 + 10);
  });

  it('moves a schedule on: on time, late and early', () => {
    const next = (due: string) => planComplete('i1', item('bins', { repeat: thu, due }), ME, T0, TODAY).nextDue;
    expect(next(TODAY)).toBe('2027-01-21');
    expect(next('2026-12-31')).toBe('2027-01-21'); // long past: one jump, never a second old date
    expect(next('2027-01-21')).toBe('2027-01-28'); // done early keeps the grid
  });

  it('lowers the flare of a repeating to-do with the turn it was about', () => {
    const { s, get } = setup({ repeat: thu, due: '2027-01-14', flare: { by: YOU, at: T0 } });
    s.apply(planComplete('i1', get(), ME, T0 + 1, TODAY).ops);
    expect(get()).toMatchObject({ due: '2027-01-21' });
    expect(get().flare ?? null).toBeNull();
  });

  it('counts an after-done rule from today', () => {
    expect(planComplete('i1', item('sheets', { repeat: sheets, due: '2027-01-02' }), ME, T0, TODAY).nextDue).toBe('2027-01-29');
    expect(planComplete('i1', item('sheets', { repeat: sheets, due: '2027-01-20' }), ME, T0, TODAY).nextDue).toBe('2027-01-29');
  });

  it('finishes a series at its last day, and undo reopens it', () => {
    const { s, get, history } = setup({ repeat: { ...thu, until: '2027-01-20' }, due: '2027-01-14' });
    const plan = planComplete('i1', get(), ME, T0 + 1, TODAY);
    s.apply(plan.ops);
    expect(plan.nextDue).toBeNull();
    expect(get().done).toBe(true);
    s.apply(planUndoComplete(plan.doneId, history(plan.doneId)!, get(), T0 + 2));
    expect(get()).toMatchObject({ done: false, due: '2027-01-14' });
  });

  it('writes one completion when both phones finish the same turn offline', () => {
    const { s, get, history } = setup({ repeat: thu, due: '2027-01-14' });
    const a = planComplete('i1', get(), ME, T0 + 20, TODAY);
    const b = planComplete('i1', get(), YOU, T0 + 10, TODAY);
    s.apply(a.ops);
    s.apply(b.ops);
    expect(a.doneId).toBe(b.doneId);
    expect(get().due).toBe('2027-01-21');
    expect(doerOf(history(a.doneId)!)).toEqual({ by: YOU, at: T0 + 10 });
  });

  it('credits whoever does it after an undo, not whoever did it before', () => {
    const { s, get, history } = setup({ repeat: thu, due: '2027-01-14' });
    const first = planComplete('i1', get(), YOU, T0 + 1, TODAY);
    s.apply(first.ops);
    s.apply(planUndoComplete(first.doneId, history(first.doneId)!, get(), T0 + 2));
    expect(get().due).toBe('2027-01-14');
    s.apply(planComplete('i1', get(), ME, T0 + 3, TODAY, { existing: history }).ops);
    expect(doerOf(history(first.doneId)!)).toEqual({ by: ME, at: T0 + 3 });
    expect(history(first.doneId)?.undoneAt).toBeUndefined();
  });

  it('does not drag a to-do back when somebody has moved it since', () => {
    const { s, get, history } = setup({ repeat: thu, due: '2027-01-14' });
    const plan = planComplete('i1', get(), ME, T0, TODAY);
    s.apply(plan.ops);
    s.apply([{ op: 'merge', coll: COLL.items, id: 'i1', patch: { due: '2027-02-01' } }]);
    s.apply(planUndoComplete(plan.doneId, history(plan.doneId)!, get(), T0));
    expect(get().due).toBe('2027-02-01');
  });

  it('keeps completions of a private list private', () => {
    expect(planComplete('i1', item('x'), ME, T0, TODAY, { isPrivate: true }).ops[0]).toMatchObject({ opts: { private: true } });
    expect(planComplete('i1', item('x'), ME, T0, TODAY).ops[0]).not.toHaveProperty('opts');
  });

  it('lists two weeks of done things, newest first, without undone ones', () => {
    const d = (day: string, at: number, over: Partial<DoneDoc> = {}): DoneDoc => ({
      kind: 'done', listId: 'L', itemId: 'i', title: 't', day, cycle: 'once', prevDue: null, by: { [ME]: at }, ...over,
    });
    const rows = doneBlock([
      { id: 'a', data: d(TODAY, 1) }, { id: 'b', data: d('2027-01-10', 5) }, { id: 'c', data: d('2027-01-01', 9) },
      { id: 'u', data: d(TODAY, 7, { undoneAt: 8 }) }, { id: 'o', data: d(TODAY, 7, { listId: 'other' }) }, { id: 'buy', data: { kind: 'buy' } },
    ], 'L', TODAY);
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
  });
});
