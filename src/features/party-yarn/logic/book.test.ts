import { describe, expect, it } from 'vitest';
import { A, B, MIN, T0, linesOf, yarnOf } from './fixtures';
import { authored, buildBook, keptPages, lineId, missingTurns, shelfTotals, toBookPages } from './book';
import type { BuildInput } from './book';

const title = { mineSealed: true, revealed: true, pa: 'One', pb: 'Two' };
const build = (patch: Partial<BuildInput> = {}) => buildBook({ yarn: yarnOf(8), lines: linesOf(8), title, fallback: 'F', now: T0 + 99, by: B, ...patch });
const people = [{ id: A, name: 'Ada', color: '#111111' }, { id: B, name: 'Bo', color: '#222222' }];

describe('kept pages', () => {
  it('starts with the opener and leaves out lifted, missing and unsent lines', () => {
    const pages = keptPages(yarnOf(4), linesOf(6, { 2: { text: null, lifted: 1 }, 3: null }));
    expect(pages.map((p) => p.turn)).toEqual([0, 1, 4]);
    expect(pages[0]).toEqual({ turn: 0, by: null, text: 'The tide came in early.' });
    expect(pages[2]).toEqual({ turn: 4, by: B, text: 'Line 4.', at: T0 + 4 * MIN, dice: ['yd-0007', 'yd-0008'], claim: 'a' });
    expect(missingTurns(yarnOf(4), linesOf(6, { 3: null }))).toEqual([3]);
  });
  it('has no opener page on a blank page, and signs a bottle', () => {
    expect(keptPages(yarnOf(1, { opener: null }), linesOf(1)).map((p) => p.turn)).toEqual([1]);
    expect(keptPages(yarnOf(0, { opener: { id: 'btl_1', text: 'x', genre: 'bottle', by: B } }), new Map())[0]).toMatchObject({ turn: 0, by: B });
  });
  it('sorts by turn with two digits', () => {
    expect([lineId('m', 2), lineId('m', 12)]).toEqual(['m.02', 'm.12']);
  });
});

describe('the book', () => {
  it('snapshots everything a reader needs', () => {
    const book = build({ meta: { picks: { [A]: 'b', [B]: 'b' }, quiet: true } });
    expect(book).toMatchObject({ v: 1, title: 'Two', titleFrom: 'b', proposals: { [A]: 'One', [B]: 'Two' }, seats: [A, B], starter: A, genre: 'tall-tale', toldAt: T0 + 8 * MIN, boundAt: T0 + 99, boundBy: B, quiet: true });
    expect(book.pages).toHaveLength(9);
    expect(book).not.toHaveProperty('launch');
  });
  it('gives title a to the starter, also from the second seat', () => {
    expect(build({ yarn: yarnOf(8, { starter: B }) }).proposals).toEqual({ [B]: 'One', [A]: 'Two' });
  });
  it('records a blank page, a bottle, a launch and an ordinary yarn as what they are', () => {
    const launch = { playlistId: 'p', stepIndex: 1, returnTo: '/f/party-moonpath' };
    expect(build({ yarn: yarnOf(8, { opener: null, launch }) })).toMatchObject({ genre: 'blank', launch });
    expect(build({ yarn: yarnOf(8, { opener: { id: 'x', text: 'y', genre: 'bottle', by: A } }) }).genre).toBe('bottle');
    expect(build()).not.toHaveProperty('quiet');
  });
  it('counts only written lines on the shelf', () => {
    const books = [build(), build({ lines: linesOf(8, { 1: { text: null } }) })];
    expect(authored(books[1]!.pages)).toHaveLength(7);
    expect(shelfTotals(books)).toEqual({ books: 2, lines: 15 });
  });
});

describe('pages for reading', () => {
  it('marks a worked-in die only where its word is written', () => {
    const lines = linesOf(3, { 1: { text: 'A lantern and a crab.', claim: 'a' }, 2: { text: 'No crab here? A crab!', claim: 'ab' }, 3: { text: 'The lantern again.', claim: 'n' } });
    const labels: Record<string, string> = { 'yd-0001': 'lantern', 'yd-0002': 'crab', 'yd-0003': 'crab', 'yd-0004': 'kite', 'yd-0005': 'lantern' };
    const pages = toBookPages(keptPages(yarnOf(3), lines), people, (id) => labels[id]);
    expect(pages[0]).toEqual({ text: 'The tide came in early.' });
    expect(pages.map((p) => p.highlights?.map((h) => h.word))).toEqual([undefined, ['lantern'], ['crab'], undefined]);
    expect(pages.map((p) => p.by?.name)).toEqual([undefined, 'Ada', 'Bo', 'Ada']);
  });
});
