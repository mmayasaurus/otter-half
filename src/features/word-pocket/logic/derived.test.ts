// Stone, facts, shelf, league, proposals, Today.
import { describe, expect, it } from 'vitest';
import type { InboxItem } from '@/core/services';
import { makeTestDictionary } from '@/kits/word-kit/testing';
import { eligibleFacts, factsOfDay, shelfOf } from './facts';
import type { FactId } from './facts';
import { ME, YOU, albumFrom, find, manyWords, note, pocketOf, vouched } from './fixtures';
import { daysBothPlayed, longestWord, mostPlayed, raftBest } from './league';
import { planProposal } from './propose';
import { stoneOf } from './stone';
import { forYou } from './today';

describe("today's stone", () => {
  const words = ['sposh', 'quoll', 'fipple', 'oxter', 'zarf', 'umiak'];
  const album = albumFrom(words.map((word) => find(word, 10)));
  it.each([['2026-12-25', 'umiak'], ['2026-12-26', 'fipple'], ['2026-12-27', 'zarf'], ['2026-12-28', 'zarf']])('%s is %s', (day, word) => {
    expect(stoneOf(album, day, 1000)?.word).toBe(word);
    expect(stoneOf([...album].reverse(), day, 1000)?.word).toBe(word);
  });
  it('stays when it gets its first meaning today, and moves on tomorrow', () => {
    const wrote = (at: number) => albumFrom(words.map((word) => find(word, 10)), [note('umiak', { firstAt: at })]);
    expect(stoneOf(wrote(1000), '2026-12-25', 1000)?.word).toBe('umiak');
    expect(stoneOf(wrote(999), '2026-12-25', 1000)?.word).not.toBe('umiak');
  });
  it('ignores what was found today, unless there is nothing else', () => {
    expect(stoneOf(albumFrom([find('umiak', 1000), find('sposh', 999)]), '2026-12-25', 1000)?.word).toBe('sposh');
    expect(stoneOf(albumFrom([find('zarf', 1200), find('quoll', 1100), find('oxter', 1100)]), '2026-12-25', 1000)?.word).toBe('oxter');
    expect(stoneOf([], '2026-12-25', 1000)).toBeNull();
  });
  it('comes back to old words once everything means something', () => {
    const done = albumFrom(words.map((word) => find(word, 10)), words.map((word) => note(word, { firstAt: 20 })));
    expect(stoneOf(done, '2026-12-25', 1000)?.word).toBe('umiak');
  });
});

describe('odd facts', () => {
  const dayOf = (at: number) => `day-${Math.floor(at / 100)}`;
  const ids = (...args: Parameters<typeof pocketOf>) => eligibleFacts(pocketOf(...args), dayOf).map((fact) => fact.id);
  const spread = (words: string[], more: (i: number) => Partial<ReturnType<typeof find>> = () => ({})) =>
    words.map((word, i) => ({ ...find(word, i * 100, ME, `word-${i}`), ...more(i) }));

  it.each<[FactId, Parameters<typeof pocketOf>, Parameters<typeof pocketOf>]>([
    ['first-letter', [spread(manyWords(10))], [spread(manyWords(9))]],
    ['first-find', [spread(manyWords(10))], [spread(manyWords(9))]],
    ['spiky', [spread(['quop', 'zarf', 'oxter'])], [spread(['quop', 'zarf', 'umiak'])]],
    ['best-beach', [spread(manyWords(5), () => ({ foundIn: 'word-tidepool' }))], [spread(manyWords(5), (i) => ({ foundIn: i ? 'word-tidepool' : 'x' }))]],
    ['big-day', [spread(manyWords(3), () => ({ foundAt: 5 }))], [spread(manyWords(3), (i) => ({ foundAt: i < 2 ? 5 : 500 }))]],
    [
      'both-days',
      [spread(manyWords(6), (i) => ({ foundAt: Math.floor(i / 2) * 100, foundBy: i % 2 ? ME : YOU }))],
      [spread(manyWords(6), (i) => ({ foundAt: Math.floor(i / 2) * 100, foundBy: i % 2 && i > 1 ? ME : YOU }))],
    ],
    ['no-vowels', [[find('crwth')]], [[find('quop')]]],
    ['doubles', [spread(['aa', 'bb', 'cc', 'dd', 'ee'])], [spread(['aa', 'bb', 'cc', 'dd', 'ef'])]],
    ...(['both-lines', 'twin-stars', 'noises'] as const).map((id): [FactId, Parameters<typeof pocketOf>, Parameters<typeof pocketOf>] => {
      const words = manyWords(3);
      const notes = words.map((word) =>
        note(word, id === 'twin-stars'
          ? { stars: { [ME]: 1, [YOU]: 1 } }
          : { lines: { [ME]: { t: 'a', at: 2, k: 'noise' }, ...(id === 'both-lines' ? { [YOU]: { t: 'b', at: 1 } } : {}) } }));
      return [id, [spread(words), notes], [spread(words), notes.slice(1)]];
    }),
    ['house-words', [[], [], ['yeet', 'snorfle', 'blep'].map((word) => vouched(word))], [[], [], ['yeet', 'snorfle'].map((word) => vouched(word))]],
  ])('%s: at its threshold and one below', (id, enough, short) => {
    expect(ids(...enough)).toContain(id);
    expect(ids(...short)).not.toContain(id);
  });

  it('breaks ties the same way everywhere', () => {
    const facts = eligibleFacts(pocketOf([
      ...['ba', 'be', 'bi', 'bo', 'bu', 'ca', 'ce', 'ci', 'co', 'cu'].map((word, i) => find(word, i < 3 ? 900 + i : 100 + i)),
      find('crwth', 101), find('hm', 100),
    ]), dayOf);
    expect(facts.find((fact) => fact.id === 'first-letter')).toMatchObject({ letter: 'c', n: 6 });
    expect(facts.find((fact) => fact.id === 'no-vowels')).toMatchObject({ word: 'hm' });
    expect(facts.find((fact) => fact.id === 'big-day')).toMatchObject({ n: 9, at: 100 });
  });

  it('picks three a day, whatever order they come in', () => {
    const facts = eligibleFacts(pocketOf(spread([...manyWords(10), 'crwth', 'quop', 'zarf', 'oxter']), [], ['yeet', 'snorfle', 'blep'].map((word) => vouched(word))), dayOf);
    expect(facts.length).toBeGreaterThan(3);
    const today = factsOfDay(facts, '2026-12-25');
    expect(today).toHaveLength(3);
    expect(factsOfDay([...facts].reverse(), '2026-12-25')).toEqual(today);
    const days = ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'].map((day) => factsOfDay(facts, day).map((fact) => fact.id).join());
    expect(new Set(days).size).toBeGreaterThan(1);
  });
});

describe('the alphabet shelf', () => {
  it('counts finds by first letter', () => {
    const shelf = shelfOf([{ word: 'quop' }, { word: 'quoll' }, { word: 'zarf' }]);
    expect(shelf).toMatchObject({ lit: 2 });
    expect(shelf.niches).toHaveLength(26);
    expect(shelf.niches.find(({ letter }) => letter === 'q')?.n).toBe(2);
    expect(shelf.missing).toHaveLength(24);
  });
});

describe('league', () => {
  it('counts a date once, whoever played what', () => {
    expect(daysBothPlayed([
      [{ id: 'y2026', data: { d: { '12-24': 1, '12-25': 1 } } }, { id: 'best.m-sam', data: { b: { x: 3 } } }],
      [{ id: 'y2026', data: { d: { '12-25': 1 } } }, { id: 'y2027', data: { d: { '12-25': 1 } } }],
      [{ id: 'all', data: { d: { '01-01': 1 } } }, { id: 'y2028', data: null }, { id: 'y2029', data: { d: [1] } }],
    ])).toBe(3);
    expect(daysBothPlayed([])).toBe(0);
  });
  it('takes the better of the two stored bests', () => {
    const docs = [{ id: `best.${ME}`, data: { b: { net: 4, odd: 'x' } } }, { id: `best.${YOU}`, data: { b: { net: 7 } } }, { id: 'best.old', data: { b: { net: 99 } } }];
    expect(raftBest(docs, 'net', [ME, YOU])).toBe(7);
    expect(raftBest(docs, 'odd', [ME, YOU])).toBeNull();
    expect(raftBest(docs, 'build', [ME, YOU])).toBeNull();
    expect(raftBest(docs, 'net', [ME])).toBe(4);
  });
  it('most played: enough plays, then the later one, then list order', () => {
    const game = (id: string, plays: number, lastPlayedAt = 0) => ({ id, plays, lastPlayedAt });
    expect(mostPlayed([game('a', 4), game('b', 3)])).toBeNull();
    expect(mostPlayed([game('a', 5), game('b', 9)])?.id).toBe('b');
    expect(mostPlayed([game('a', 5, 10), game('b', 5, 20)])?.id).toBe('b');
    expect(mostPlayed([game('a', 5, 10), game('b', 5, 10)])?.id).toBe('a');
    expect(mostPlayed([])).toBeNull();
  });
  it('longest word: found or vouched, the earlier of equals', () => {
    expect(longestWord(pocketOf([find('quop')], [], [vouched('snorfle')]))?.word).toBe('snorfle');
    expect(longestWord(pocketOf([find('fipple', 9), find('gowpen', 5)]))?.word).toBe('gowpen');
    expect(longestWord(pocketOf([find('gowpen', 5), find('fipple', 5)]))?.word).toBe('fipple');
    expect(longestWord(pocketOf([find('fipple', 5)], [], [vouched('blorps', { decidedAt: 3 })]))?.word).toBe('blorps');
    expect(longestWord(new Map())).toBeNull();
  });
});

describe('planProposal', () => {
  const dict = makeTestDictionary({ words: ['quop', 'tea'], common: ['tea'], vouched: ['yeet'] });
  it.each([
    ['  ', { plan: 'empty' }],
    ['no-way!', { plan: 'letters' }],
    ['ab', { plan: 'short' }],
    ['snorflingly', { plan: 'long' }],
    ['Yeet', { plan: 'vouched', word: 'yeet' }],
    ['quop', { plan: 'base', word: 'quop' }],
    [' Snorfle ', { plan: 'ask', word: 'snorfle' }],
  ])('%j', (raw, plan) => expect(planProposal(raw, dict)).toEqual(plan));
});

describe('the For you list', () => {
  const item = (id: string, more: Partial<InboxItem>): InboxItem => ({
    id, v: 1, to: ME, from: YOU, feature: 'word-tidepool', kind: 'turn', title: id, body: null, link: null, key: null, at: 1, readAt: null, ...more,
  });
  const installed = new Set(['word-tidepool', 'word-pocket', 'us-chat']);
  it('keeps turns, gifts and unread news from installed word games, oldest first', () => {
    const rows = forYou([
      item('news', { kind: 'info', at: 9 }), item('read-news', { kind: 'info', readAt: 5 }), item('nudge', { kind: 'nudge' }),
      item('own', { feature: 'word-pocket' }), item('chat', { feature: 'us-chat' }), item('gone', { feature: 'word-flotsam' }),
      item('read-turn', { readAt: 5, at: 4 }), item('gift', { kind: 'gift', at: 2 }),
    ], installed);
    expect(rows.map((row) => row.id)).toEqual(['gift', 'read-turn', 'news']);
  });
  it('stops at eight', () => {
    expect(forYou(Array.from({ length: 12 }, (_, i) => item(`t${i}`, { at: i })), installed)).toHaveLength(8);
  });
});
