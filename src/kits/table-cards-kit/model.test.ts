import { describe, expect, it } from 'vitest';
import {
  HIDDEN, JOKER_A, JOKER_B, SUITS, cardId, colourOf, freshDeck, isAdjacentRank, isHidden, isJoker, isStandard, pipValue, rankOf, sameRank, sameSuit,
  suitOf,
} from './index';

describe('card ids', () => {
  it('lays suits out in blocks of thirteen', () => {
    expect(cardId('hearts', 7)).toBe(19);
    expect(SUITS.map((s) => [cardId(s, 1), cardId(s, 13)])).toEqual([[0, 12], [13, 25], [26, 38], [39, 51]]);
    expect(suitOf(51)).toBe('clubs');
    expect(rankOf(51)).toBe(13);
    for (const c of freshDeck()) expect(cardId(suitOf(c), rankOf(c))).toBe(c);
  });

  it('refuses to name the suit or rank of a joker or a hidden card', () => {
    for (const bad of [HIDDEN, JOKER_A, JOKER_B, 54, 1.5]) {
      expect(() => suitOf(bad)).toThrow(RangeError);
      expect(() => rankOf(bad)).toThrow(RangeError);
    }
    expect(() => cardId('hearts', 0)).toThrow(RangeError);
    expect(() => cardId('hearts', 14)).toThrow(RangeError);
    expect(() => pipValue(HIDDEN)).toThrow(RangeError);
  });

  it('knows its predicates', () => {
    expect([0, 51, 52, HIDDEN].map(isStandard)).toEqual([true, true, false, false]);
    expect([51, 52, 53, 54].map(isJoker)).toEqual([false, true, true, false]);
    expect(isHidden(HIDDEN)).toBe(true);
    expect([0, 13, 26, 39, JOKER_A, JOKER_B].map(colourOf)).toEqual(['black', 'red', 'red', 'black', 'red', 'black']);
    expect(sameRank(cardId('spades', 9), cardId('clubs', 9))).toBe(true);
    expect(sameRank(JOKER_A, JOKER_A)).toBe(false);
    expect(sameSuit(0, 12)).toBe(true);
    expect(sameSuit(HIDDEN, HIDDEN)).toBe(false);
  });

  it('compares neighbouring ranks, around the corner only when asked', () => {
    const [ace, two, king] = [cardId('spades', 1), cardId('hearts', 2), cardId('clubs', 13)];
    expect(isAdjacentRank(ace, two)).toBe(true);
    expect(isAdjacentRank(ace, king)).toBe(false);
    expect(isAdjacentRank(ace, king, { wrap: true })).toBe(true);
    expect(isAdjacentRank(ace, JOKER_A)).toBe(false);
  });

  it('counts pips', () => {
    expect([1, 2, 10, 11, 12, 13].map((r) => pipValue(cardId('clubs', r)))).toEqual([1, 2, 10, 10, 10, 10]);
    expect(pipValue(JOKER_B)).toBe(0);
  });
});
