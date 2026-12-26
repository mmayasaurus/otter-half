import { describe, expect, it } from 'vitest';
import { parseCards } from '@/kits/table-cards-kit';
import { LUCK } from './content';
import { featsOf, luckOf, scoreLines } from './report';
import { CLASSIC, game, type CrazyRules, type CrazyState, type HandResult } from './rules';

const NAMES: [string, string] = ['Sam', 'Robin'];
const card = (code: string): number => parseCards(code)[0]!;
const hand = (o: Partial<HandResult>): HandResult => ({
  hand: 1, winner: 0, why: 'out', points: 12, last: card('7H'), left: [[], parseCards('KC 2C')], drew: [2, 3], reshuffles: 0, ...o,
});
const over = (log: HandResult[], o: Partial<CrazyState> = {}, length: CrazyRules['length'] = '100'): CrazyState => ({
  ...game.setup({ ...CLASSIC, length }, { seed: 'r', n: 0 }, { firstSeat: 0 }), phase: 'over', eights: [2, 2], log: log.map((h, i) => ({ ...h, hand: i + 1 })), ...o,
});

describe('score lines', () => {
  it('list every hand, the points under whoever took it', () => {
    expect(scoreLines(over([hand({}), hand({ winner: 1, why: 'count', points: 4 }), hand({ winner: null, why: 'count', points: 0 })]))).toEqual([
      { label: 'Hand 1', values: [12, '–'], cards: parseCards('KC 2C') },
      { label: 'Hand 2', values: ['–', 4] },
      { label: 'Hand 3', values: ['–', '–'] },
    ]);
  });
  it('say what was left over after a single hand', () => {
    expect(scoreLines(over([hand({})], {}, 'single'))).toEqual([{ label: 'Cards left over', values: [0, 2] }]);
  });
});

describe('the luck report', () => {
  const headline = (drew: [number, number], eights: [number, number], hands = 3): string | undefined =>
    luckOf(over(Array.from({ length: hands }, (_, i) => hand({ drew: i === 0 ? drew : [0, 0] })), { eights }), NAMES)?.headline;
  it('puts what came next to what usually comes', () => {
    expect(luckOf(over([hand({ drew: [2, 3] }), hand({ drew: [1, 9] })]), NAMES)?.lines).toEqual([
      { label: 'Cards drawn', values: ['3', '12'] },
      { label: 'Eights received', values: ['2', '2'] },
      { label: 'Eights to expect', values: ['1.3', '2.0'] },
    ]);
  });
  it('chooses a headline', () => {
    expect(headline([4, 4], [5, 2])).toBe(LUCK.favourite);
    expect(headline([4, 4], [1, 1])).toBe(LUCK.hardly);
    expect(headline([2, 13], [3, 3])).toBe("Robin's otter was up to its elbows in the stock.");
    expect(headline([13, 2], [3, 3])).toBe("Sam's otter was up to its elbows in the stock.");
    expect(headline([4, 4], [3, 2])).toBe(LUCK.fair);
    expect(headline([4, 4], [4, 2])).toBe(LUCK.ordinary);
    expect(headline([1, 1], [1, 1], 1)).toBe(LUCK.fair); // too few cards to call it scarce
  });
  it('counts the hand that was running when a match is called off', () => {
    expect(luckOf(over([hand({})], { phase: 'play', drew: [5, 0] }), NAMES)?.lines[0]!.values).toEqual(['7', '3']);
  });
  it('says nothing when it cannot see both hands', () => expect(luckOf(over([hand({})], { eights: [1, -1] }), NAMES)).toBeNull());
});

describe('feats', () => {
  it('are found in the hands, in order, once per seat', () => {
    const s = over([
      hand({ drew: [0, 4] }), hand({ points: 63, last: card('8C') }), hand({ points: 80 }), hand({ winner: 1, reshuffles: 2, last: card('8D'), drew: [1, 1] }),
    ]);
    expect(featsOf(s)).toEqual([
      { id: 'eight-out', line: 'went out on an eight', seat: 0, feed: true },
      { id: 'eight-out', line: 'went out on an eight', seat: 1, feed: true },
      { id: 'big-catch', line: 'caught 80 points in one hand', seat: 0, feed: true },
      { id: 'twice-round', line: 'went twice through the stock', seat: 1, feed: false },
      { id: 'clean-hand', line: 'went out without drawing a card', seat: 0, feed: false },
    ]);
  });
  it('need the hand to be won by going out', () => {
    expect(featsOf(over([hand({ why: 'count', points: 60, last: null, drew: [0, 0] }), hand({ winner: null, why: 'count', points: 0, last: null })]))).toEqual([]);
    expect(featsOf(over([hand({ points: 49 })]))).toEqual([]);
  });
});
