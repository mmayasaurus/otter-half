import { describe, expect, it } from 'vitest';
import { HIDDEN, cardCode, cardName, cardShort, formatCards, freshDeck, parseCards, rankLabel } from './index';
import { TEXT } from './text';

describe('names and notation', () => {
  it('names cards for people', () => {
    expect(parseCards('7H AS 10S X1 X2 ??').map(cardName)).toEqual(['seven of hearts', 'ace of spades', 'ten of spades', 'sun joker', 'moon joker', 'face-down card']);
    expect(parseCards('7H 10S AD X1 X2 ??').map(cardShort)).toEqual(['7♥', '10♠', 'A♦', '★', '☆', '▮']);
    expect(rankLabel(10)).toBe('10');
    expect(() => rankLabel(14)).toThrow(RangeError);
    expect(() => cardName(99)).toThrow(RangeError);
  });

  it('writes and reads codes', () => {
    expect(parseCards('7S 7H 7D 8D 9D KC')).toEqual([6, 19, 32, 33, 34, 51]);
    const all = freshDeck({ jokers: 2 });
    expect(parseCards(formatCards(all))).toEqual(all);
    expect(new Set(all.map(cardCode)).size).toBe(54);
    expect(cardCode(HIDDEN)).toBe('??');
    expect(parseCards('')).toEqual([]);
  });

  it('is relaxed about case, tens, commas and suit glyphs', () => {
    expect(parseCards('10h, ts\n7♥ a♣️')).toEqual(parseCards('TH TS 7H AC'));
  });

  it('names the token it cannot read', () => {
    for (const bad of ['1S', '11H', '7X', 'HELLO', 'X3']) expect(() => parseCards(`7S ${bad}`)).toThrow(new SyntaxError(`cannot read the card "${bad}"`));
  });

  it('speaks piles and hands', () => {
    expect(TEXT.pileName('Stock', 31, undefined, 'Draw')).toBe('Stock, 31 cards. Draw.');
    expect(TEXT.pileName('Stock', 0, undefined, undefined)).toBe('Stock, empty');
    expect(TEXT.pileName('Discard', 6, 51, undefined)).toBe('Discard, 6 cards, top card king of clubs');
    expect(TEXT.handName('Your hand', 10)).toBe('Your hand, 10 cards');
    expect(TEXT.opponentHidden("Robin's hand", 1)).toBe("Robin's hand: 1 card, face down");
  });
});
