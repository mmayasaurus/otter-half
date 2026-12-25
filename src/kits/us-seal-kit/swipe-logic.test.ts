import { describe, expect, it } from 'vitest';
import { pile, pruneVoted, stampFor, swipeVote, tilt } from './swipe-logic';

describe('swipeVote', () => {
  const at = (dx: number, dy = 0, vx = 0, later = true) => swipeVote({ dx, dy, vx }, later);
  it('distance, flicks and their mirrors', () => {
    expect([at(96), at(95), at(-96), at(-95)]).toEqual(['yes', null, 'no', null]);
    expect([at(24, 0, 0.5), at(23, 0, 2), at(24, 0, 0.49), at(-24, 0, -0.5), at(24, 0, -3)]).toEqual(['yes', null, null, 'no', null]);
  });
  it('later: up, nearly straight, and only when offered', () => {
    expect([at(0, -110), at(59, -110), at(60, -110), at(0, -109), at(0, -300, 0, false)]).toEqual(['later', 'later', null, null, null]);
  });
  it('stamps and tilt', () => {
    expect(stampFor(48, 0, true)).toEqual({ vote: 'yes', opacity: 0.5 });
    expect(stampFor(-200, 0, true)).toEqual({ vote: 'no', opacity: 1 });
    expect(stampFor(10, -110, true)?.vote).toBe('later');
    expect(stampFor(10, -110, false)?.vote).toBe('yes');
    expect([tilt(18), tilt(900), tilt(-900)]).toEqual([1, 12, -12]);
  });
});

describe('the pile', () => {
  it('a feature that keeps passing the whole list: voted cards stay off', () => {
    const keys = ['a', 'b', 'c'];
    const voted = [{ key: 'a', next: 'b' }, { key: 'b', next: 'c' }];
    expect(pile(keys, voted, null)).toEqual(['c']);
    expect(pile(keys, [...voted, { key: 'c' }], null)).toEqual([]);
  });
  it('a feature that drops voted cards: records are forgotten, so the card may come back later', () => {
    expect(pruneVoted([{ key: 'a', next: 'b' }], ['b', 'c'])).toEqual([]);
  });
  it('a "later" card re-queued further down is shown again in its turn', () => {
    expect(pile(['a', 'b', 'c'], [{ key: 'a', next: 'b' }], null)).toEqual(['b', 'c']);
    expect(pile(['b', 'c', 'a'], [{ key: 'a', next: 'b' }], null)).toEqual(['b', 'c', 'a']);
  });
  it('the undone card is on top wherever the feature lists it, even before it is back in the list', () => {
    expect(pile(['b', 'a'], [], 'a')).toEqual(['a', 'b']);
    expect(pile(['b'], [], 'a')).toEqual(['a', 'b']);
  });
});
