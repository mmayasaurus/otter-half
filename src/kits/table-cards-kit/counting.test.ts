import { describe, expect, it } from 'vitest';
import { fifteens, formatCards, freshDeck, pairsIn, parseCards, runsIn } from './index';

const shape = (text: string) => {
  const c = parseCards(text);
  return { fifteens: fifteens(c).length, pairs: pairsIn(c).length, runs: runsIn(c).map((r) => r.length) };
};

describe('cribbage counters', () => {
  it.each([
    ['5H 5D 5S JC 5C', { fifteens: 8, pairs: 6, runs: [] }],
    ['7S 7H 8D 8C 9S', { fifteens: 4, pairs: 2, runs: [3, 3, 3, 3] }],
    ['4S 4H 5D 6C 6S', { fifteens: 4, pairs: 2, runs: [3, 3, 3, 3] }],
    ['AS 2H 3D 4C 5S', { fifteens: 1, pairs: 0, runs: [5] }],
    ['2S 4H 6D 8C TS', { fifteens: 0, pairs: 0, runs: [] }],
  ])('%s', (hand, want) => {
    expect(shape(hand)).toEqual(want);
  });

  it('keeps the ace low and each run ascending', () => {
    expect(runsIn(parseCards('QS KH AD'))).toEqual([]);
    expect(runsIn(parseCards('9S 7H 8D')).map(formatCards)).toEqual(['7H 8D 9S']);
    expect(() => fifteens(freshDeck().slice(0, 9))).toThrow(RangeError);
  });
});
