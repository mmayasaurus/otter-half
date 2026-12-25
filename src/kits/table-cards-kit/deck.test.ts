import { describe, expect, it } from 'vitest';
import { HIDDEN, deal, drawTop, formatCards, freshDeck, recycle, removeCards, topOf } from './index';

const cur = { seed: 'otter', n: 0 };
const sorted = (x: number[]): number[] => [...x].sort((a, b) => a - b);

describe('decks', () => {
  it('starts in id order', () => {
    expect(freshDeck()).toEqual(Array.from({ length: 52 }, (_, i) => i));
    expect(freshDeck({ jokers: 1 }).slice(-1)).toEqual([52]);
    expect(freshDeck({ jokers: 2 })).toHaveLength(54);
    expect(freshDeck({ jokers: 2 }).slice(-2)).toEqual([52, 53]);
    const short = freshDeck({ ranks: [1, 9, 10, 11, 12, 13] });
    expect(short).toHaveLength(24);
    expect(freshDeck({ ranks: [13, 9, 9, 1, 12, 11, 10] })).toEqual(short);
  });

  it('deals the whole deck once, the same way every time', () => {
    const deck = freshDeck();
    const d = deal(cur, deck, [10, 10]);
    expect(d.hands.map((h) => h.length)).toEqual([10, 10]);
    expect(d.stock).toHaveLength(32);
    expect(sorted([...d.hands.flat(), ...d.stock])).toEqual(deck);
    expect(deck).toEqual(freshDeck());
    expect(deal(cur, deck, [10, 10])).toEqual(d);
    expect(d.cur).not.toEqual(cur);
    expect(cur).toEqual({ seed: 'otter', n: 0 });
  });

  it('keeps its golden deal for ever', () => {
    const d = deal(cur, freshDeck(), [10, 10]);
    expect({ hands: d.hands.map(formatCards), stock: formatCards(d.stock), n: d.cur.n }).toMatchInlineSnapshot(`
      {
        "hands": [
          "QH 3C 5D AC 2C 4D AS TC 5H 8D",
          "5S 4C 2H 4S 7C QD JH KD 5C TD",
        ],
        "n": 51,
        "stock": "QC KC TH 3D 6C JC 8H 6D 9S 6S AD TS 6H 9D KH 9H JD JS 3H 7H 8C 8S 7S AH 7D QS 2D 3S 2S 9C 4H KS",
      }
    `);
  });

  it('deals round-robin from the top and skips full hands', () => {
    const whole = deal(cur, freshDeck(), [0]).stock; // the shuffled deck itself
    const top = [...whole].reverse();
    const d = deal(cur, freshDeck(), [1, 3]);
    expect(d.hands).toEqual([[top[0]], [top[1], top[2], top[3]]]);
    expect(d.stock).toEqual(whole.slice(0, -4));
  });

  it('refuses impossible deals and ignores repeated ids', () => {
    expect(() => deal(cur, freshDeck(), [30, 23])).toThrow(RangeError);
    expect(() => deal(cur, freshDeck(), [-1])).toThrow(RangeError);
    const d = deal(cur, [1, 1, 2, 3], [1]);
    expect(sorted([...d.hands[0]!, ...d.stock])).toEqual([1, 2, 3]);
  });
});

describe('piles', () => {
  it('keeps the top at the end', () => {
    expect(topOf([1, 2, 3])).toBe(3);
    expect(topOf([])).toBeUndefined();
    expect(drawTop([1, 2, 3])).toEqual({ drawn: [3], rest: [1, 2] });
    expect(drawTop([1, 2, 3], 2)).toEqual({ drawn: [3, 2], rest: [1] });
    expect(drawTop([1], 4)).toEqual({ drawn: [1], rest: [] });
    expect(drawTop([], 1)).toEqual({ drawn: [], rest: [] });
    expect(drawTop([HIDDEN, HIDDEN])).toEqual({ drawn: [HIDDEN], rest: [HIDDEN] });
  });

  it('turns a discard pile into a new stock', () => {
    const r = recycle(cur, [1, 2, 3, 4, 5]);
    expect(r.discard).toEqual([5]);
    expect(sorted(r.stock)).toEqual([1, 2, 3, 4]);
    expect(r.cur.n).toBeGreaterThan(cur.n);
    expect(recycle(cur, [1, 2, 3], { keepTop: 2 }).discard).toEqual([2, 3]);
    expect(sorted(recycle(cur, [1, 2, 3], { keepTop: 0 }).stock)).toEqual([1, 2, 3]);
    expect(recycle(cur, [7])).toEqual({ stock: [], discard: [7], cur });
  });

  it('removes exactly the cards asked for', () => {
    expect(removeCards([1, 2, 3], [3, 1])).toEqual([2]);
    expect(() => removeCards([1, 2], [5])).toThrow(RangeError);
  });
});
