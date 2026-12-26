import { expect, it } from 'vitest';
import type { OutboxRecord } from '../types';
import { cleanOutbox, pruneOutbox, pushOutbox, restoreOutbox, takeOutbox } from './outbox';

const DAY = 86_400_000;
const input = { kind: 'breath', source: 'pet-calm', refId: 'even-tide', minutes: 1, share: 'me' } as const;
const rec = (tryId: string, at = 0): OutboxRecord => ({ tryId, at, day: '2026-03-01', input, plain: input });
const ids = (list: OutboxRecord[]) => list.map((r) => r.tryId);

it('keeps the ten newest', () => {
  let list: OutboxRecord[] = [];
  for (let i = 0; i < 12; i++) list = pushOutbox(list, rec(`t${i}`));
  expect(ids(list)).toEqual(['t2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11']);
});

it('never holds the same try twice', () => {
  expect(ids(pushOutbox([rec('a'), rec('b')], rec('a')))).toEqual(['b', 'a']);
  expect(ids(restoreOutbox([rec('b'), rec('a')], rec('a')))).toEqual(['a', 'b']);
});

it('drops what is older than seven days', () => {
  expect(ids(pruneOutbox([rec('old', 0), rec('edge', 1), rec('new', DAY)], 7 * DAY + 1))).toEqual(['edge', 'new']);
});

it('takes the oldest out before it is sent and puts it back in front when refused', () => {
  const { record, rest } = takeOutbox([rec('a'), rec('b')]);
  expect([record?.tryId, ids(rest)]).toEqual(['a', ['b']]);
  expect(ids(restoreOutbox(rest, rec('a')))).toEqual(['a', 'b']);
  expect(takeOutbox([])).toEqual({ record: null, rest: [] });
});

it('loses the oldest, never the newest, when a refused record comes back to a full list', () => {
  const full = Array.from({ length: 10 }, (_, i) => rec(`t${i}`, i));
  const { record, rest } = takeOutbox(full);
  const grown = pushOutbox(rest, rec('new', 99));
  expect(ids(restoreOutbox(grown, record!))).toEqual(ids(grown));
  expect(ids(restoreOutbox(rest, record!))).toEqual(ids(full));
});

it('survives a damaged pref', () => {
  expect(cleanOutbox({})).toEqual([]);
  expect(ids(cleanOutbox([null, 3, { tryId: 'x' }, rec('ok')]))).toEqual(['ok']);
});
