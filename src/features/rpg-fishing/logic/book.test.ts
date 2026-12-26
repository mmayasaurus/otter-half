import { describe, expect, it } from 'vitest';
import type { RecordDoc, TackleDoc } from '../model';
import { bookEntry, bothHooks, jointSpots, landedBy, landingsAt, metAt, readAll, readCrate, readRecord, readTackle, shelve } from './book';
import { sizeText, unitFor } from './size';

const rec = (species: string, by: string, o: Partial<RecordDoc> = {}): RecordDoc => ({ v: 1, species, by, firstAt: 100, n: 1, best: { mm: 100, at: 100, castId: 'c' }, ...o });
const tackle = (by: string, mms: number[], species = 'clerkfish'): TackleDoc => ({ v: 1, by, sinceNew: {}, recent: mms.map((mm, i) => ({ castId: `c${i}`, species, mm, spot: 'bollard-end', at: i })) });

describe('a page', () => {
  it('belongs first to the earlier landing, and to the smaller id when both are the same moment', () => {
    const none = new Map<string, TackleDoc>();
    expect(bookEntry('clerkfish', shelve([rec('clerkfish', 'm-b', { firstAt: 50 }), rec('clerkfish', 'm-a')]), none)?.first.by).toBe('m-b');
    expect(bookEntry('clerkfish', shelve([rec('clerkfish', 'm-b'), rec('clerkfish', 'm-a')]), none)?.first.by).toBe('m-a');
    expect(bookEntry('harbor-dab', shelve([]), none)).toBeNull();
  });
  it('mends a best from the last landings, per person', () => {
    const shelf = shelve([rec('clerkfish', 'm-a'), rec('clerkfish', 'm-b')]);
    const lines = bookEntry('clerkfish', shelf, new Map([['m-a', tackle('m-a', [90, 180])], ['m-b', tackle('m-b', [400], 'harbor-dab')]]))!.lines;
    expect(lines.map((x) => [x.by, x.mm])).toEqual([['m-a', 180], ['m-b', 100]]);
  });
  it('has no size for what is not a fish, and no page for what this build does not know', () => {
    const shelf = shelve([rec('odd-sock', 'm-a', { best: undefined }), rec('fish-from-next-year', 'm-a')]);
    expect(bookEntry('odd-sock', shelf, new Map())!.lines[0]!.mm).toBeNull();
    expect([...shelf.keys()]).toEqual(['odd-sock']);
  });
});

describe('the shelf', () => {
  const shelf = shelve([rec('clerkfish', 'm-a', { n: 3 }), rec('clerkfish', 'm-b'), rec('odd-sock', 'm-a'), rec('kelp-dawdler', 'm-b')]);
  it('counts for the two of you, and per person only for the rules', () => {
    expect([metAt(shelf, 'bollard-end'), metAt(shelf, 'shade-pool'), metAt(shelf, 'quiet-jetty')]).toEqual([1, 1, 0]);
    expect([...landedBy(shelf, 'm-a')]).toEqual(['clerkfish', 'odd-sock']);
    expect(landingsAt(shelf, 'bollard-end', 'm-a')).toBe(4);
    expect(landingsAt(shelf, 'bollard-end', 'm-b')).toBe(1);
  });
  it('crosses hooks only for two people who are both here', () => {
    expect(bothHooks(shelf, 'clerkfish', ['m-a', 'm-b'])).toBe(true);
    expect(bothHooks(shelf, 'clerkfish', ['m-a'])).toBe(false);
    expect(bothHooks(shelf, 'clerkfish', ['m-a', 'm-c'])).toBe(false);
    expect(jointSpots(shelf, ['m-a', 'm-b']).map((s) => s.id)).toEqual(['bollard-end']);
    // an oddity is no joint act
    expect(jointSpots(shelve([rec('odd-sock', 'm-a'), rec('odd-sock', 'm-b')]), ['m-a', 'm-b'])).toEqual([]);
  });
});

describe('careful readers', () => {
  it('leave out what they do not understand', () => {
    const good = rec('clerkfish', 'm-a');
    const rows = [
      { id: 'clerkfish.m-a', data: good }, { id: 'clerkfish.m-b', data: good }, { id: 'clerkfish.m-a', data: { ...good, v: 2 } },
      { id: 'clerkfish.m-a', data: { ...good, by: undefined } }, { id: 'x', data: null }, { id: 'clerkfish.m-a', data: { ...good, firstAt: 'soon' } },
    ];
    expect(readAll(rows, readRecord)).toEqual([good]);
    expect(readTackle({ id: 'm-b', data: { v: 1, by: 'm-a' } })).toBeNull();
    expect(readTackle({ id: 'm-a', data: { v: 1, by: 'm-a', recent: [{ castId: 1 }, 'x'], sinceNew: { a: 2, b: 'c' }, pin: { species: 'clerkfish' } } }))
      .toEqual({ v: 1, by: 'm-a', recent: [], sinceNew: { a: 2 }, pin: null });
    expect(readCrate({ id: '2031-03-03.m-b', data: { v: 1, by: 'm-a', day: '2031-03-03' } })).toBeNull();
    expect(readCrate({ id: '2031-03-03.m-a', data: { v: 1, by: 'm-a', day: '2031-03-03', landed: 1, parcels: { 1: { mats: { x: 1, y: 'z' }, xp: 5 }, 9: {} }, settled: { 1: true, 3: 'yes' } } }))
      .toEqual({ v: 1, by: 'm-a', day: '2031-03-03', landed: 1, parcels: { 1: { mats: { x: 1 }, xp: 5 } }, settled: { 1: true } });
  });
});

describe('sizes', () => {
  it('come in the units of the phone', () => {
    expect(sizeText(314, 'cm')).toBe('31.4 cm');
    expect(sizeText(314, 'in')).toBe('12.4 in');
    expect([unitFor('en-US'), unitFor('en-GB'), unitFor('de')]).toEqual(['in', 'cm', 'cm']);
  });
});
