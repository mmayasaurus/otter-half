import { describe, expect, it } from 'vitest';
import type { KeyDate } from '@/kits/us-common-kit';
import { eventRef, occRef, parseOccId, refRoute, routes, seatOf, slotId, type PrepDoc, type Row } from '../model';
import { countWords, dayMarks, movedSlots, myNoteFor, prepProgress, shelfCards, stripCards, turningText, visibleItems, visibleSlots } from './shelf';
import { ME, YOU, occ } from './testkit';

const T = '2026-06-10';
const date = (id: string, d: Partial<KeyDate> & { day: string }): KeyDate => ({ id, kind: 'countdown', title: id, yearly: false, who: 'both', createdBy: ME, ...d });
const item = (id: string, d: Partial<Extract<PrepDoc, { t: 'item' }>> = {}): Row<PrepDoc> => ({ id, createdAt: Number(id.slice(1)), data: { v: 1, t: 'item', dateId: 'd', text: id, by: ME, ...d } });
const slot = (by: string, occDay: string, dateId = 'd'): Row<PrepDoc> => ({ id: slotId(dateId, occDay, by === ME ? 0 : 1), data: { v: 1, t: 'slot', dateId, occ: occDay, by, env: 'e' } });

describe('shelfCards', () => {
  const list = [
    date('later', { day: '2026-07-01' }), date('b', { day: '2026-06-12' }), date('a', { day: '2026-06-12' }), date('gone', { day: '2026-06-08' }),
    date('long gone', { day: '2026-05-01' }), date('bday', { day: '1995-06-11', kind: 'birthday', yearly: true }), date('visit', { day: '2026-08-01', kind: 'visit' }),
    date('removed', { day: '2026-06-11', deletedAt: 1 }),
  ];
  const { coming, passed } = shelfCards(list, T);
  it('sorts by days left, then title', () => {
    expect(coming.map((c) => [c.date.id, c.inDays])).toEqual([['bday', 1], ['a', 2], ['b', 2], ['later', 21], ['visit', 52]]);
    expect(coming[0].turning).toBe(31);
  });
  it('keeps passed one-offs for 30 days', () => expect(passed.map((c) => c.date.id)).toEqual(['gone']));
  it('pins the next visit while apart, at most six', () => {
    expect(stripCards(coming, true).map((c) => c.date.id)[0]).toBe('visit');
    expect(stripCards(coming, false).map((c) => c.date.id)[0]).toBe('bday');
    expect(stripCards([...coming, ...coming], false)).toHaveLength(6);
  });
  it('words the numbers', () => {
    expect(turningText(coming[0])).toBe('turning 31');
    expect(turningText({ turning: 5, date: { kind: 'anniversary' } })).toBe('5 years');
    expect([0, 1, 12, -1, -3].map((n) => countWords(n))).toEqual([
      { big: 'Today', small: '' }, { big: 'Tomorrow', small: '' }, { big: '12', small: 'days' }, { big: '1', small: 'day ago' }, { big: '3', small: 'days ago' },
    ]);
  });
});

describe('dayMarks', () => {
  it('puts a yearly date on every year it covers, never before it began', () => {
    const marks = dayMarks([date('b', { day: '2025-06-13', kind: 'birthday', yearly: true })], [], '2024-01-01', '2027-12-31');
    expect(marks.map((m) => [m.day, m.detail])).toEqual([['2025-06-13', undefined], ['2026-06-13', 'turning 1'], ['2027-06-13', 'turning 2']]);
  });
  it('does not say the same anniversary twice', () => {
    const since = date('together-since', { day: '2021-06-13', kind: 'anniversary', yearly: true, fixed: 'together-since' });
    const stones = [{ id: 'years-5', day: '2026-06-13', label: '5 years together', kind: 'years' as const }, { id: 'days-1900', day: '2026-06-20', label: 'x', kind: 'days' as const }];
    expect(dayMarks([since], stones, '2026-06-01', '2026-06-30').map((m) => m.key)).toEqual(['together-since.2026-06-13', 'days-1900']);
  });
});

describe('prep', () => {
  const docs = [item('i3'), item('i1', { doneFor: '2026-06-20' }), item('i2', { only: YOU, doneFor: '2026-06-20' }), item('i4', { deletedAt: 1 }), item('i5', { dateId: 'other' }), slot(ME, '2026-06-20')];
  it('lists in the order added, without what only my partner sees', () => {
    expect(visibleItems(docs, 'd', ME).map((r) => r.id)).toEqual(['i1', 'i3']);
    expect(visibleItems(docs, 'd', YOU).map((r) => r.id)).toEqual(['i1', 'i2', 'i3']);
  });
  it('counts ticks for this time round only', () => {
    expect(prepProgress(docs, 'd', '2026-06-20', ME)).toEqual({ done: 1, total: 2 });
    expect(prepProgress(docs, 'd', '2027-06-20', ME)).toEqual({ done: 0, total: 2 });
  });
});

describe('hidden notes', () => {
  const docs = [slot(ME, '2026-06-20'), slot(YOU, '2026-06-20'), slot(YOU, '2025-06-20')];
  it('stay out of sight until the day', () => {
    expect(visibleSlots(docs, ME, T).map((s) => [s.data.by, s.data.occ])).toEqual([[ME, '2026-06-20'], [YOU, '2025-06-20']]);
    expect(visibleSlots(docs, ME, '2026-06-20')).toHaveLength(3);
  });
  it('follow a date that moved', () => {
    const NOW = Date.UTC(2026, 5, 10, 12);
    const move = (d: KeyDate[], stale = false) => movedSlots(docs, d, ME, T, NOW, () => stale);
    expect(move([date('d', { day: '2026-06-25' })]).map((m) => [m.slot.id, m.day])).toEqual([[slotId('d', '2026-06-20', 0), '2026-06-25']]);
    expect(move([date('d', { day: '2026-06-20' })], true)).toMatchObject([{ day: '2026-06-20', title: 'd' }]);
    expect(move([date('d', { day: '2026-06-20' })])).toEqual([]);
  });
  it('wait for a removed date as long as it can be put back', () => {
    const NOW = Date.UTC(2026, 5, 10, 12);
    const gone = (daysAgo: number) => movedSlots(docs, [date('d', { day: '2026-06-20', deletedAt: NOW - daysAgo * 86_400_000 })], ME, T, NOW);
    expect(gone(0)).toEqual([]);
    expect(gone(29)).toEqual([]);
    expect(gone(31)).toMatchObject([{ day: null }]);
    expect(movedSlots(docs, [], ME, T, NOW)).toEqual([]);
    expect(movedSlots([slot(ME, '2026-06-20', 'together-since')], [], ME, T, NOW)).toEqual([]);
    expect(movedSlots(docs, [date('d', { day: '2026-06-01', yearly: false })], ME, T, NOW)).toEqual([]);
  });
  it('are still mine while they move to the new day', () => {
    expect(myNoteFor(visibleSlots(docs, ME, T), 'd', ME, '2026-06-25', T)?.data.occ).toBe('2026-06-20');
    expect(myNoteFor(visibleSlots(docs, ME, T), 'd', ME, '2026-06-20', T)?.data.occ).toBe('2026-06-20');
    expect(myNoteFor(visibleSlots([slot(ME, '2025-06-20')], ME, T), 'd', ME, '2026-06-20', T)).toBeUndefined();
  });
});

describe('ids, seats and refs', () => {
  it('splits an occurrence id by position', () => {
    expect(parseOccId('a.b.2026-06-13')).toEqual({ eventId: 'a.b', occDay: '2026-06-13' });
    expect(['', '2026-06-13', '.2026-06-13', 'abc-2026-06-13', 'abc.2026-6-13'].map(parseOccId)).toEqual([null, null, null, null, null]);
  });
  it('gives each member a stable seat', () => {
    expect([seatOf('b', ['b', 'a']), seatOf('a', ['b', 'a']), seatOf('a', ['a'])]).toEqual([1, 0, 0]);
  });
  it('uses the event itself as the ref of a one-off', () => {
    expect(occRef(occ('a', { day: T, title: 'Film' }))).toEqual({ ...eventRef('a', 'Film'), emoji: '🗓️' });
  });
  it('knows where each ref opens', () => {
    expect(refRoute('event', 'x')).toBe('/e/x?first=1');
    expect(refRoute('occ', 'x.2026-06-13')).toBe('/e/x/2026-06-13');
    expect(refRoute('date', 'd')).toBe('/countdowns/d');
    expect(refRoute('idea', 'i')).toBe('/someday');
    expect(refRoute('note', slotId('d.1', '2026-06-13', 1))).toBe('/countdowns/d.1');
    expect([refRoute('note', 'junk'), refRoute('occ', 'junk'), refRoute('what', 'x')]).toEqual([null, null, null]);
    expect(routes.create({ day: T, someday: 'a b' })).toBe('/new?day=2026-06-10&someday=a%20b');
    expect(routes.edit('x', T, 'one')).toBe('/e/x/2026-06-10/edit?scope=one');
  });
});
