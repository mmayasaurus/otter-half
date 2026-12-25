import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { SPARKS } from '../content/sparks';
import { sessionPath } from '../links';
import { partnerPlace, sparksFor, storyOrder, tonightLine, whoTells } from './misc';
import { offsetsOf, visibleRange } from './virtual';

describe('partnerPlace', () => {
  it('knows three places and nothing finer', () => {
    expect(partnerPlace(null)).toBe('offline');
    expect(partnerPlace({ online: false, at: '/f/party-rather' })).toBe('offline');
    for (const at of ['party-rather', '/f/party-rather', '/f/party-rather/s/123', '/f/party-sandbar/shelf']) expect(partnerPlace({ online: true, at })).toBe('sandbar');
    for (const at of [null, undefined, '/', '/f/us-chat', '/f/us-party-planner']) expect(partnerPlace({ online: true, at })).toBe('elsewhere');
  });
});

describe('tonightLine', () => {
  const H = 3_600_000;
  it('speaks for eight hours, then asks again', () => {
    expect(tonightLine({ setting: 'together', mood: 'cozy', setAt: 100 * H }, 101 * H)).toBe('Dealing for a cozy night together.');
    expect(tonightLine({ setting: 'apart', mood: 'adventurous', setAt: 100 * H }, 101 * H)).toBe('Dealing for an adventurous night apart.');
    expect(tonightLine({ setting: 'apart', setAt: 100 * H }, 101 * H)).toBe('Dealing for a night apart.');
    expect(tonightLine({ setting: 'apart', mood: 'made-up', setAt: 100 * H }, 101 * H)).toBe('Dealing for a night apart.');
    expect(tonightLine({ setting: 'together', setAt: 100 * H }, 108 * H)).toBe('Set tonight?');
    expect(tonightLine({ setting: 'apart', setAt: 0 }, 1)).toBe('Set tonight?');
  });
});

describe('stories and sparks', () => {
  it('orders the pick by the seed alone', () => {
    const s = ['c', 'a', 'b', 'e', 'd'].map((id) => ({ id }));
    expect(storyOrder(s, rng('day'))).toEqual(storyOrder([...s].reverse(), rng('day')));
  });
  it('says who tells it', () => {
    const pip = { id: 'b', name: 'Pip' };
    expect([whoTells('a', 'a', pip), whoTells('b', 'a', pip), whoTells(undefined, 'a', pip), whoTells('zz', 'a', pip), whoTells('b', 'a', null)])
      .toEqual(['Yours to tell', "Pip's to tell", 'One for you both', 'One for you both', 'One for you both']);
  });
  it("offers a game's own sparks first, then the general ones", () => {
    const s = sparksFor('quiz');
    expect(s).toHaveLength(16);
    expect(s.slice(0, 6).every((x) => x.family === 'quiz')).toBe(true);
    expect(sparksFor(null)).toHaveLength(10);
  });
  it('has six sparks a family and ten for all', () => {
    const n = (f: string) => SPARKS.filter((x) => x.family === f).length;
    expect(['talk', 'quiz', 'bluff', 'create', 'coop', 'story', 'out-and-about', 'any'].map(n)).toEqual([6, 6, 6, 6, 6, 6, 6, 10]);
  });
});

describe('sessionPath', () => {
  it('uses the party route unless a game says otherwise', () => {
    expect(sessionPath('party-a', 'x', {})).toBe('/s/x');
    expect(sessionPath('party-a', 'x', { 'party-a': null })).toBe('/');
    expect(sessionPath('party-a', 'x', { 'party-a': (id) => `/r/${id}` })).toBe('/r/x');
    expect(sessionPath('toString', 'x', {})).toBe('/s/x');
  });
});

describe('visibleRange', () => {
  const offsets = offsetsOf(100, () => 10);
  it('covers the viewport plus the overscan', () => {
    expect(offsets.at(-1)).toBe(1000);
    expect(visibleRange(offsets, 0, 100, 6)).toEqual([0, 15]);
    expect(visibleRange(offsets, 500, 100, 2)).toEqual([48, 61]);
    expect(visibleRange(offsets, 900, 100, 6)).toEqual([84, 99]);
  });
  it('survives overscroll, short lists and nothing at all', () => {
    expect(visibleRange(offsets, -50, 100, 0)).toEqual([0, 9]);
    expect(visibleRange(offsets, 5000, 100, 0)).toEqual([99, 99]);
    expect(visibleRange(offsetsOf(0, () => 10), 0, 100)).toBeNull();
    expect(visibleRange(offsets, 0, 0, 0)).toEqual([0, 0]);
  });
  it('handles mixed heights', () => {
    const mixed = offsetsOf(4, (i) => [48, 196, 196, 48][i]!);
    expect(visibleRange(mixed, 50, 100, 0)).toEqual([1, 1]);
  });
});
