import { describe, expect, it } from 'vitest';
import type { CareEntry, CareItem } from '@/kits/pet-cove-kit';
import { bedOf, byBed } from './bed';
import { INVITE_MS } from './constants';
import { initialStalk, liveStalk } from './growth';
import { momentsSince, playlist, seenAfter } from './seen';
import type { Watched } from './seen';
import { careFrom, isJoinFresh, isOpen } from './window';

const now = Date.UTC(2026, 4, 6, 12);
const today = '2026-05-06';

describe('seven days', () => {
  it('ends on the dot', () => {
    expect(isOpen({ at: now - INVITE_MS + 1 }, now)).toBe(true);
    expect(isOpen({ at: now - INVITE_MS }, now)).toBe(false);
  });
  it('offers a join card only for my partner’s fresh plantings', () => {
    const item = { id: 'i', acceptedBy: ['b'], createdAt: now };
    const stalk = { plantedBy: 'b', plantedAt: now - INVITE_MS + 1 };
    expect(isJoinFresh(item, stalk, 'a', [], now)).toBe(true);
    expect(isJoinFresh(item, stalk, 'a', [], now + 1)).toBe(false);
    expect(isJoinFresh(item, stalk, 'a', ['i'], now)).toBe(false);
    expect(isJoinFresh(item, stalk, 'b', [], now)).toBe(false);
    expect(isJoinFresh({ ...item, acceptedBy: ['b', 'a'] }, stalk, 'a', [], now)).toBe(false);
  });
});

describe('the care days to ask for', () => {
  const before = (d: string): string => new Date(Date.parse(d) - 86_400_000).toISOString().slice(0, 10);
  const from = (list: [string, string][]): string => careFrom(list.map(([plantedDay, throughDay]) => ({ plantedDay, throughDay })), '2026-04-01', today, before);
  it('reaches back to the oldest checkpoint, never before planting', () => {
    expect(from([])).toBe(today);
    expect(from([['2026-05-01', '2026-05-05']])).toBe('2026-05-01');
    expect(from([['2025-01-01', '2026-05-05']])).toBe('2026-04-01');
    expect(from([['2025-01-01', '2025-11-20'], ['2026-05-01', '2026-05-05']])).toBe('2025-11-19');
    expect(from([['2026-05-09', '2026-05-09']])).toBe(today);
  });
});

describe('since you were here', () => {
  const w = (itemId: string, lanterns: number, stage: Watched['view']['stage'] = 'frond', fronds = 0): Watched => ({ itemId, view: { lanterns, fronds, stage } });
  it('leads with the biggest news and folds the rest', () => {
    const m = momentsSince({ i1: { l: 1, f: 0 } }, [w('i1', 3), w('i2', 1, 'canopy'), w('i3', 0)]);
    expect(m.map((x) => `${x.itemId}:${x.kind}:${x.count}`)).toEqual(['i2:canopy:1', 'i2:lantern:1', 'i1:lantern:2']);
    expect(playlist(m)).toMatchObject({ cards: [m[0], m[1]], rest: { lanterns: 2, other: 0 } });
  });
  it('is quiet on a new phone, and about what I planted myself', () => {
    expect(momentsSince(undefined, [w('i1', 3, 'canopy')])).toEqual([]);
    expect(momentsSince({}, [{ ...w('i1', 3), mine: true }])).toEqual([]);
    expect(momentsSince({ i1: { l: 0, f: 0 } }, [{ ...w('i1', 3), mine: true }])).toHaveLength(1);
    expect(momentsSince({}, [w('i1', 3)])).toHaveLength(1);
  });
  it('never repeats itself, and never forgets when an undo takes a lantern away', () => {
    const seen = seenAfter({}, [w('i1', 2), w('i2', 0)]);
    expect(seen).toEqual({ i1: { l: 2, f: 0 }, i2: { l: 0, f: 0 } });
    expect(seenAfter(seen!, [w('i1', 1)])).toBeNull();
    expect(momentsSince(seen!, [w('i1', 2)])).toEqual([]);
  });
});

describe('bed rows', () => {
  const item = (extra: Partial<CareItem>): CareItem => ({
    id: 'i1', owner: 'raft', mode: 'parallel', module: 'pet-holdfasts', title: 'T', icon: '🌱', kind: 'goal', schedule: { kind: 'daily' }, share: 'full', createdAt: now - 9e8, acceptedBy: ['a', 'b'], ...extra,
  });
  const e = (by: string, extra: Partial<CareEntry> = {}): CareEntry => ({ id: `e${by}`, by, kind: 'goal', source: 'pet-holdfasts', refId: 'i1', at: now - 60_000, day: today, warmth: 5, share: 'full', ...extra });
  const bed = (it: CareItem, entries: CareEntry[]) =>
    bedOf({ item: it, entries, me: 'a', today, now, live: liveStalk(initialStalk(it, 'b', now - 9e8, '2026-04-25'), { entries, members: ['a', 'b'], now }) });

  it('Twin: mine is mine, theirs is only ever a present', () => {
    expect(bed(item({}), [])).toMatchObject({ state: 'open', rank: 1 });
    expect(bed(item({}), [])).not.toHaveProperty('partnerDone');
    expect(bed(item({}), [e('b')])).toMatchObject({ state: 'open', partnerDone: true });
    expect(bed(item({}), [e('a')])).toMatchObject({ state: 'done', undo: 'ea', rank: 3 });
    expect(bed(item({ per: { a: { perDay: 2, tiny: 'one' }, b: { tiny: 'secret', perDay: 5 } } }), [e('a')])).toMatchObject({ state: 'open', pips: { done: 1, target: 2 }, tiny: 'one' });
    expect(JSON.stringify(bed(item({ per: { b: { tiny: 'secret' } } }), [])).match(/secret/g)).toHaveLength(1); // the raw item only
    expect(bed(item({ per: { b: { tiny: 'secret' } } }), []).tiny).toBeUndefined();
  });
  it('Either: one tick is enough, and it says whose', () => {
    expect(bed(item({ mode: 'either' }), [e('b')])).toMatchObject({ state: 'done', doneBy: 'b' });
    expect(bed(item({ mode: 'either' }), [e('b')]).undo).toBeUndefined();
  });
  it('Side by side: mark, half lit, paw, lit', () => {
    const it = item({ mode: 'side-by-side', schedule: { kind: 'times-per-week', times: 1 } });
    expect(bed(it, []).state).toBe('mark');
    expect(bed(it, [e('a', { together: true })])).toMatchObject({ state: 'marked', undo: 'ea' });
    expect(bed(it, [e('b', { together: true })])).toMatchObject({ state: 'paw', rank: 0 });
    expect(bed({ ...it, acceptedBy: ['b'] }, [e('b', { together: true })])).toMatchObject({ state: 'paw', joined: false });
    expect(bed(it, [e('b', { together: true }), e('a', { id: 'ez', together: true, confirms: 'eb' })]).state).toBe('lit');
  });
  it('Side by side: a paw for last night leaves today open, and one a day is enough', () => {
    const it = item({ mode: 'side-by-side', schedule: { kind: 'daily' } });
    const last = e('b', { id: 'e1', at: now - 15 * 3_600_000, day: '2026-05-05', together: true });
    const late = e('a', { id: 'e2', together: true, confirms: 'e1', confirmsDay: '2026-05-05' });
    expect(bed(it, [last])).toMatchObject({ state: 'paw', rank: 0 });
    expect(bed(it, [last, late])).toMatchObject({ state: 'mark', rank: 1, undo: 'e2' });
    const again = e('b', { id: 'e2', at: now - 3_600_000, together: true });
    expect(bed(it, [last, again, e('a', { id: 'e3', together: true, confirms: 'e2' })]).state).toBe('lit');
  });
  it('orders paws, due, the rest, then done; and offers joining', () => {
    const join = bed(item({ id: 'i1', acceptedBy: ['b'] }), []);
    expect(join).toMatchObject({ state: 'join', rank: 2 });
    const rows = [{ ...join, rank: 3 as const }, { ...join, rank: 0 as const }, { ...join, rank: 1 as const }].sort(byBed);
    expect(rows.map((r) => r.rank)).toEqual([0, 1, 3]);
  });
});
