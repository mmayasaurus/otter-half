import { expect, it, vi } from 'vitest';

const disk = vi.hoisted(() => ({ value: undefined as unknown, broken: false }));
vi.mock('idb-keyval', () => ({
  get: async () => { if (disk.broken) throw new Error('no storage'); return structuredClone(disk.value); },
  update: async (_: string, fn: (cur: unknown) => unknown) => { if (disk.broken) throw new Error('no storage'); disk.value = fn(disk.value); },
}));

import { PassedCards, withPassed } from './passedStore';

it('remembers across a restart, per member, deck and tide', async () => {
  const first = new PassedCards('m1');
  first.add('deck', 1, 'c1');
  first.add('deck', 1, 'c2');
  await vi.waitFor(() => expect(JSON.stringify(disk.value)).toContain('c2'));
  const again = new PassedCards('m1');
  again.add('deck', 1, 'c3'); // before it has read what is on the phone
  await again.load();
  expect([...again.in('deck', 1)]).toEqual(['c1', 'c2', 'c3']);
  expect(again.in('deck', 2).size + again.in('other', 1).size).toBe(0);
  const partner = new PassedCards('m2');
  await partner.load();
  expect(partner.in('deck', 1).size).toBe(0);
});

it('starts afresh with a new tide, keeps a limit, and works without storage', async () => {
  let book = withPassed({}, 's', 1, ['old']);
  book = withPassed(book, 's', 2, Array.from({ length: 250 }, (_, i) => `c${i}`));
  expect(book.s.ids).toHaveLength(200);
  expect(book.s.ids.at(-1)).toBe('c249');
  disk.broken = true;
  const list = new PassedCards('m3');
  await list.load();
  list.add('deck', 1, 'c1');
  expect([...list.in('deck', 1)]).toEqual(['c1']);
});
