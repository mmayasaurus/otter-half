import { describe, expect, it } from 'vitest';
import { UNDO_MS, canUndo, listWashes, planUndo, planWash, washLabel, washedItems } from './wash';
import { doodle, note, photo } from './testkit';
import type { Wash } from './types';

const wash = (id: string, at: number, more: Partial<Wash> = {}): Wash => ({ id, at, by: 'ari', from: 1, n: 1, kinds: { note: 1, doodle: 0, photo: 0, sticker: 0 }, height: 2400, ...more });

describe('planWash', () => {
  const items = [note('a', 'ari', 10), doodle('b', 'sam', 5), photo('c', 'ari', 20), note('gone', 'ari', 1, { deletedAt: 2 }), note('old', 'ari', 1, { washId: 'w0' })];
  it('guards the state document and takes only what is on the board', () => {
    const plan = planWash({ items, state: { data: { epoch: 3 }, rev: 7 }, washId: 'w1', at: 100, me: 'sam', height: 2600 });
    expect(plan?.ops).toHaveLength(5);
    expect(plan?.ops[0]).toEqual({ op: 'merge', coll: 'us-board.state', id: 'main', patch: { epoch: 4, lastWashId: 'w1', lastWashAt: 100 }, opts: { ifRev: 7 } });
    expect(plan?.ops[1]).toMatchObject({ op: 'set', coll: 'us-board.archive', id: 'w1' });
    expect(plan?.ops.slice(2).map((o) => o.id)).toEqual(['a', 'b', 'c']);
    expect(plan?.doc).toEqual({ at: 100, by: 'sam', from: 5, n: 3, kinds: { note: 1, doodle: 1, photo: 1, sticker: 0 }, height: 2600 });
  });
  it('expects no state document the first time', () => {
    expect(planWash({ items, state: undefined, washId: 'w1', at: 100, me: 'sam', height: 2400 })?.ops[0]).toMatchObject({ patch: { epoch: 1 }, opts: { ifRev: 0 } });
  });
  it('has nothing to do on an empty board', () => {
    expect(planWash({ items: items.slice(3), state: undefined, washId: 'w', at: 1, me: 'sam', height: 2400 })).toBeNull();
  });
});

it('can be undone for 24 hours, not a millisecond more, and once', () => {
  expect(canUndo({ at: 1000 }, 1000 + UNDO_MS - 1)).toBe(true);
  expect(canUndo({ at: 1000 }, 1000 + UNDO_MS)).toBe(false);
  expect(canUndo({ at: 1000, undoneAt: 1001 }, 1002)).toBe(false);
});

it('undo touches only what still carries the wash id', () => {
  const ops = planUndo({ id: 'w1', rev: 4 }, [note('a', 'ari', 1, { washId: 'w1' }), note('b', 'ari', 1), note('c', 'ari', 1, { washId: 'w2' })], 50, 'sam');
  expect(ops).toEqual([
    { op: 'merge', coll: 'us-board.archive', id: 'w1', patch: { undoneAt: 50, undoneBy: 'sam' }, opts: { ifRev: 4 } },
    { op: 'merge', coll: 'us-board.items', id: 'a', patch: { washId: null, washedAt: null } },
  ]);
});

it('lists washes that still hold something, newest first', () => {
  const items = [note('a', 'ari', 1, { washId: 'w1' }), note('b', 'ari', 1, { washId: 'w2' }), note('c', 'ari', 1, { washId: 'w4' })];
  expect(listWashes([wash('w1', 10), wash('w2', 20), wash('w3', 30), wash('w4', 40, { undoneAt: 41 })], items).map((w) => w.id)).toEqual(['w2', 'w1']);
  expect(washedItems(items, 'w2').map((i) => i.id)).toEqual(['b']);
});

it('labels a wash in four forms', () => {
  expect(washLabel('2026-12-25', '2026-12-25')).toBe('25 Dec 2026');
  expect(washLabel('2026-12-03', '2026-12-25')).toBe('3 – 25 Dec 2026');
  expect(washLabel('2026-11-28', '2026-12-03')).toBe('28 Nov – 3 Dec 2026');
  expect(washLabel('2025-12-28', '2026-01-03')).toBe('28 Dec 2025 – 3 Jan 2026');
});
