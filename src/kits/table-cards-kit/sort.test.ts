import { describe, expect, it } from 'vitest';
import { HIDDEN, formatCards, maskWhere, maskZone, parseCards, sortHand } from './index';

describe('sorting', () => {
  const hand = parseCards('KC 2H AS 7D 2S');
  it.each([
    ['suit', false, 'AS 2S 2H KC 7D'],
    ['suit', true, '2S AS 2H KC 7D'],
    ['rank', false, 'AS 2S 2H 7D KC'],
    ['rank', true, '2S 2H 7D KC AS'],
  ] as const)('by %s, ace high %s', (by, aceHigh, want) => {
    expect(formatCards(sortHand(hand, by, { aceHigh }))).toBe(want);
    expect(formatCards(hand)).toBe('KC 2H AS 7D 2S');
  });

  it('puts jokers after the cards and hidden cards last', () => {
    expect(sortHand([HIDDEN, 53, 51, 52, HIDDEN, 0], 'suit')).toEqual([0, 51, 52, 53, HIDDEN, HIDDEN]);
    expect(sortHand([HIDDEN, 53, 51, 52, 0], 'rank')).toEqual([0, 51, 52, 53, HIDDEN]);
  });
});

describe('masking', () => {
  const zone = [3, 1, 2];
  it('keeps the count and drops the identities', () => {
    expect(maskZone(zone, false)).toEqual([HIDDEN, HIDDEN, HIDDEN]);
    const open = maskZone(zone, true);
    expect(open).toEqual(zone);
    expect(open).not.toBe(zone);
    expect(maskWhere(zone, (_, i) => i === 1)).toEqual([HIDDEN, 1, HIDDEN]);
    expect(zone).toEqual([3, 1, 2]);
  });
});
