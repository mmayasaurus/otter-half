import { describe, expect, it } from 'vitest';
import { DAY, type CapsuleRow } from './model';
import {
  canSealHalf, capsuleReady, customView, cycleStart, dueCapsuleNotices, halfState, isMonthDay, isShort, nextSeasonOpens, occ, seasonOf,
  yearCapsule, yearView, type HalfState,
} from './capsule';
import { zonedInstant } from './time';

const row = (id: string, startDay: string, openDay: string, over: Partial<CapsuleRow> = {}): CapsuleRow => ({
  id, v: 1, kind: 'year', title: `${startDay.slice(0, 4)} Year Capsule`, startDay, openDay,
  openAt: zonedInstant(openDay, '00:00', 'UTC'), promptSet: 1, createdBy: 'a', createdAt: 0, opened: {}, ...over,
});

describe('cycle maths', () => {
  it('puts 29 February on the 28th in common years', () => {
    expect(occ('02-29', 2027)).toBe('2027-02-28');
    expect(occ('02-29', 2028)).toBe('2028-02-29');
    expect(occ('02-29', 2100)).toBe('2100-02-28');
  });
  it('finds the latest capsule day', () => {
    expect(cycleStart('06-12', '2026-06-12')).toBe('2026-06-12');
    expect(cycleStart('06-12', '2026-06-11')).toBe('2025-06-12');
  });
  it('follows the season vectors', () => {
    const y2026 = { id: 'y2026', startDay: '2026-06-12', openDay: '2027-06-12' };
    expect(seasonOf('06-12', '2026-06-01')).toEqual(y2026);
    expect(seasonOf('06-12', '2026-07-27')).toEqual(y2026);
    expect(seasonOf('06-12', '2026-07-28')).toBeNull();
    expect(nextSeasonOpens('06-12', '2026-07-28')).toBe('2027-05-29');
    expect(seasonOf('06-12', '2027-05-28')).toBeNull();
    expect(seasonOf('06-12', '2027-05-29')).toEqual({ id: 'y2027', startDay: '2027-06-12', openDay: '2028-06-12' });
    expect(seasonOf('02-29', '2027-02-20')).toEqual({ id: 'y2027', startDay: '2027-02-28', openDay: '2028-02-29' });
  });
  it('checks month-days', () => {
    expect(['06-12', '02-29'].every(isMonthDay)).toBe(true);
    expect(['02-30', '13-01', '6-1', null].some(isMonthDay)).toBe(false);
  });
  it('writes the record in the starter zone', () => {
    const c = yearCapsule({ id: 'y2026', startDay: '2026-06-12', openDay: '2027-06-12' }, { tz: 'Asia/Kolkata', me: 'a', now: 5 });
    expect(c).toMatchObject({ kind: 'year', title: '2026 Year Capsule', openAt: Date.UTC(2027, 5, 11, 18, 30), createdBy: 'a', opened: {} });
  });
});

describe('halves', () => {
  it('hides my own half after exactly a week', () => {
    const mine = { sealedAt: 1000, locked: false };
    expect(halfState(undefined, 0)).toBe('none');
    expect(halfState(mine, 1000 + 7 * DAY - 1)).toBe('soft');
    expect(halfState(mine, 1000 + 7 * DAY)).toBe('set');
    expect(halfState({ ...mine, locked: true }, 2000)).toBe('set');
  });
  it('closes a day before opening', () => {
    expect(canSealHalf(10 * DAY, 9 * DAY - 1)).toBe(true);
    expect(canSealHalf(10 * DAY, 9 * DAY)).toBe(false);
  });
});

describe('yearView', () => {
  const view = (today: string, capsules: CapsuleRow[], half: HalfState = 'none', md: string | null = '06-12') =>
    yearView({ md, today, now: Date.parse(`${today}T12:00:00Z`), me: 'a', capsules, half: () => half });
  const y26 = row('y2026', '2026-06-12', '2027-06-12');

  it('asks for a capsule day first', () => expect(view('2026-06-12', [], 'none', null).current.kind).toBe('setup'));
  it('offers the season', () => expect(view('2026-06-05', []).current).toMatchObject({ kind: 'season', season: { id: 'y2026' } }));
  it('rests between seasons', () => expect(view('2026-09-01', []).current).toEqual({ kind: 'off', opensOn: '2027-05-29' }));
  it('lets a late half be written out of season', () => expect(view('2026-12-01', [y26]).current.kind).toBe('write'));
  it('shows soft wax, then the sealed dial', () => {
    expect(view('2026-06-20', [y26], 'soft').current.kind).toBe('soft');
    expect(view('2027-06-02', [y26], 'set').current).toMatchObject({ kind: 'sealed', daysLeft: 10 });
  });
  it('stops offering a half in the last day', () => expect(view('2027-06-11', [y26]).current.kind).toBe('closing'));
  it('offers the new season beside the capsule that is about to open', () =>
    expect(view('2027-06-01', [y26], 'set').also).toMatchObject({ kind: 'season', season: { id: 'y2027' } }));
  it('has a ready capsule and a fresh season on the day', () => {
    const v = view('2027-06-12', [y26], 'set');
    expect(v.ready.map((c) => c.id)).toEqual(['y2026']);
    expect(v.current).toMatchObject({ kind: 'season', season: { id: 'y2027' } });
  });
  it('files opened ones, newest first, and ignores custom and sunk capsules', () => {
    const v = view('2028-09-01', [
      { ...y26, opened: { a: 1 } }, row('y2027', '2027-06-12', '2028-06-12', { opened: { a: 1 } }),
      row('x', '2020-01-01', '2020-02-01', { kind: 'custom', opened: { a: 1 } }), row('y2025', '2025-06-12', '2026-06-12', { deletedAt: 1, opened: { a: 1 } }),
    ]);
    expect(v.opened.map((c) => c.id)).toEqual(['y2027', 'y2026']);
    expect(v.current.kind).toBe('off');
  });
});

describe('custom capsules', () => {
  const c = row('c1', '2026-03-01', '2026-03-30', { kind: 'custom', openAt: undefined });
  it('fills, comes due and opens per person', () => {
    expect(customView(c, '2026-03-29', 'a')).toBe('filling');
    expect(customView(c, '2026-03-30', 'a')).toBe('ready');
    expect(customView({ ...c, opened: { a: 1 } }, '2026-04-02', 'a')).toBe('opened');
  });
  it('counts 29 days as short and 30 as long', () => {
    expect(isShort(c)).toBe(true);
    expect(isShort({ startDay: '2026-03-01', openDay: '2026-03-31' })).toBe(false);
  });
  it('is ready only for whoever has not opened it', () => {
    const o = { now: 0, today: '2026-03-30' };
    expect(capsuleReady([c], { me: 'a', ...o })).toBe(true);
    expect(capsuleReady([{ ...c, opened: { a: 1 } }], { me: 'a', ...o })).toBe(false);
    expect(capsuleReady([{ ...c, deletedAt: 1 }], { me: 'a', ...o })).toBe(false);
  });
  it('tells the partner for two weeks', () => {
    const due = (today: string, x = c): number => dueCapsuleNotices([x], { partner: 'b', now: 0, today }).length;
    expect([due('2026-03-29'), due('2026-03-30'), due('2026-04-13'), due('2026-04-14')]).toEqual([0, 1, 1, 0]);
    expect(due('2026-03-30', { ...c, opened: { b: 1 } })).toBe(0);
  });
});
