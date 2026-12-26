import { describe, expect, it } from 'vitest';
import { filterAlbum, groupAlbum, isNew, milestoneProgress, nextBlank, sortAlbum } from './album';
import type { GroupContext, Sort } from './album';
import { ME, YOU, albumFrom, find, note } from './fixtures';

const ctx: GroupContext = { meId: ME, partner: { id: YOU, name: 'Robin' }, monthOf: (at) => (at >= 100 ? 'December 2026' : 'November 2026') };
const album = albumFrom(
  [find('quop', 120), find('zoaea', 50, YOU), find('fipple', 110, YOU), find('gowpen', 110), find('qoph', 40, 'm-old')],
  [note('quop', { lines: { [YOU]: { t: 'x', at: 130 } } }), note('zoaea', { stars: { [YOU]: 1 } }), note('gowpen', { stars: { [ME]: 1 } })],
);
const order = (sort: Sort) =>
  groupAlbum(sortAlbum(album, sort, ctx), sort, ctx).map((group) => [group.heading, ...group.words.map((item) => item.word)].join(' '));

describe('sorting and grouping', () => {
  it('newest first, by month, ties in word order', () => {
    expect(order('newest')).toEqual(['December 2026 quop fipple gowpen', 'November 2026 zoaea qoph']);
  });
  it('A to Z by first letter', () => {
    expect(order('alpha')).toEqual(['F fipple', 'G gowpen', 'Q qoph quop', 'Z zoaea']);
  });
  it('longest first', () => {
    expect(order('length')).toEqual(['6 letters fipple gowpen', '5 letters zoaea', '4 letters qoph quop']);
  });
  it('mine, then theirs, then anybody else', () => {
    expect(order('finder')).toEqual(['Found by you quop gowpen', 'Found by Robin fipple zoaea', 'Found on this Raft qoph']);
  });
});

describe('filters', () => {
  const words = (filter: Parameters<typeof filterAlbum>[1]) => filterAlbum(album, filter).map((item) => item.word).sort();
  it('either star, no meaning, first letter', () => {
    expect(words({ by: 'all' })).toHaveLength(5);
    expect(words({ by: 'starred' })).toEqual(['gowpen', 'zoaea']);
    expect(words({ by: 'blank' })).toEqual(['fipple', 'gowpen', 'qoph', 'zoaea']);
    expect(words({ by: 'letter', letter: 'q' })).toEqual(['qoph', 'quop']);
  });
});

describe('nextBlank', () => {
  const sorted = sortAlbum(album, 'alpha', ctx); // fipple gowpen qoph quop zoaea; quop has a meaning
  it('goes on, skips what has a meaning and wraps', () => {
    expect(nextBlank(sorted, 'qoph')).toBe('zoaea');
    expect(nextBlank(sorted, 'zoaea')).toBe('fipple');
    expect(nextBlank(sorted, 'snorfle')).toBe('fipple');
  });
  it('never offers the word itself', () => {
    expect(nextBlank(sorted.filter((item) => item.word === 'qoph' || item.word === 'quop'), 'qoph')).toBeNull();
  });
});

describe('isNew', () => {
  const [quop, zoaea, fipple, gowpen] = album;
  it('dots only what my partner did since', () => {
    expect(isNew(quop!, 125, YOU)).toBe(true); // a line at 130
    expect(isNew(quop!, 130, YOU)).toBe(false);
    expect(isNew(fipple!, 100, YOU)).toBe(true);
    expect(isNew(zoaea!, 100, YOU)).toBe(false);
    expect(isNew(gowpen!, 100, YOU)).toBe(false); // I found it
  });
  it('dots nothing on a first visit, or alone', () => {
    expect(isNew(fipple!, 0, YOU)).toBe(false);
    expect(isNew(fipple!, 100, null)).toBe(false);
  });
  it('also when their line is underneath mine', () => {
    const [item] = albumFrom([find('quop')], [note('quop', { lines: { [ME]: { t: 'a', at: 30 }, [YOU]: { t: 'b', at: 20 } } })]);
    expect(isNew(item!, 10, YOU)).toBe(true);
  });
});

describe('milestoneProgress', () => {
  it.each([
    [0, { next: 25, toGo: 25, fraction: 0, reached: 0 }],
    [24, { next: 25, toGo: 1, fraction: 24 / 25, reached: 0 }],
    [25, { next: 50, toGo: 25, fraction: 0, reached: 25 }],
    [124, { next: 250, toGo: 126, fraction: 0.16, reached: 100 }],
    [1000, { next: null, toGo: 0, fraction: 1, reached: 1000 }],
    [1500, { next: null, toGo: 0, fraction: 1, reached: 1000 }],
  ])('at %i', (n, expected) => expect(milestoneProgress(n)).toEqual(expected));
});
