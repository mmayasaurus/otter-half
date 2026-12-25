import { describe, expect, it } from 'vitest';
import {
  HIDDEN, bestMelds, bestMeldsAfterLayoffs, deal, discardOptions, findRuns, findSets, formatCards, freshDeck, layoffs, meldKind, parseCards, pipValue,
  type CardId,
} from './index';

const p = parseCards;
const say = (melds: CardId[][]): string[] => melds.map(formatCards);
/** A repeatable mix of the same cards. */
const mix = (cards: CardId[], n: number): CardId[] => deal({ seed: 'mix', n: n * 100 }, cards, []).stock;

describe('candidates', () => {
  it('finds every set', () => {
    expect(say(findSets(p('7S 7H 7D 2C')))).toEqual(['7S 7H 7D']);
    const four = findSets(p('7S 7H 7D 7C'));
    expect(four).toHaveLength(5);
    expect(four.map((s) => s.length)).toEqual([3, 3, 3, 3, 4]);
    expect(formatCards(four[4]!)).toBe('7S 7H 7C 7D'); // fan order
  });

  it('finds every run', () => {
    const runs = findRuns(p('5S 3S 7S 4S 6S'));
    expect(runs.map((r) => r.length)).toEqual([3, 3, 3, 4, 4, 5]);
    expect(findRuns(p('3S 4S 5H'))).toEqual([]);
    expect(findRuns(p('3S 4S'), { min: 2 })).toHaveLength(1);
  });

  it('puts the ace where the game allows', () => {
    const high = p('QH KH AH');
    const low = p('AH 2H 3H');
    const wrap = p('KH AH 2H');
    expect(findRuns(high)).toEqual([]);
    expect(say(findRuns(high, { aceHigh: true }))).toEqual(['QH KH AH']);
    expect(findRuns(high, { aceHigh: 'both' })).toHaveLength(1);
    expect(findRuns(low)).toHaveLength(1);
    expect(findRuns(low, { aceHigh: true })).toEqual([]);
    expect(findRuns(low, { aceHigh: 'both' })).toHaveLength(1);
    for (const aceHigh of [false, true, 'both'] as const) expect(findRuns(wrap, { aceHigh })).toEqual([]);
    const suit = freshDeck().slice(0, 13);
    expect(Math.max(...findRuns(suit, { aceHigh: 'both' }).map((r) => new Set(r).size))).toBe(13);
    expect(findRuns(suit, { aceHigh: 'both' }).every((r) => new Set(r).size === r.length)).toBe(true);
  });

  it('names one group', () => {
    expect(meldKind(p('7S 7H 7D'))).toBe('set');
    expect(meldKind(p('9D 7D 8D'))).toBe('run');
    expect(meldKind(p('9D 7D 8D'), { runs: false })).toBeNull();
    expect(meldKind(p('9D 7D 8S'))).toBeNull();
    expect(meldKind(p('7S 7H'))).toBeNull();
    expect(meldKind(p('7S 7H X1'))).toBeNull();
    expect(meldKind([6, 6, 6])).toBeNull();
    expect(meldKind(p('QH KH AH'))).toBeNull();
    expect(meldKind(p('QH KH AH'), { aceHigh: 'both' })).toBe('run');
  });

  it('refuses hidden cards', () => {
    const hand = [0, 1, 2, HIDDEN];
    expect(() => findSets(hand)).toThrow(RangeError);
    expect(() => findRuns(hand)).toThrow(RangeError);
    expect(() => bestMelds(hand, pipValue)).toThrow(RangeError);
  });
});

describe('bestMelds', () => {
  it.each([
    ['7S 7H 7D 8D 9D KC', ['7D 8D 9D'], '7S 7H KC', 24],
    ['5S 5H 5D 5C 6C 7C 2D', ['5S 5H 5D', '5C 6C 7C'], '2D', 2],
    ['3S 4S 5S 6S 7S 5H 5D', ['3S 4S 5S 6S 7S'], '5H 5D', 10],
    ['3S 4S 5S 6S 7S 8S 5H 5D', ['5S 5H 5D', '6S 7S 8S'], '3S 4S', 7],
    ['AS 2S 3S 4H 4D 4C 9D TD JD QD', ['AS 2S 3S', '4H 4C 4D', '9D TD JD QD'], '', 0],
    ['QH KH AH', [], 'AH QH KH', 21],
  ])('%s', (hand, melds, dead, total) => {
    const cards = p(hand);
    for (let i = 0; i < 25; i++) {
      const r = bestMelds(mix(cards, i), pipValue);
      expect({ melds: say(r.melds), dead: formatCards(r.deadwood), total: r.total }).toEqual({ melds, dead, total });
    }
  });

  it('leaves jokers out and ignores repeated ids', () => {
    const r = bestMelds([...p('7S 7H 7D X1'), 6], pipValue);
    expect(say(r.melds)).toEqual(['7S 7H 7D']);
    expect(r.deadwood).toEqual([52]);
  });

  it('honours which kinds count', () => {
    expect(bestMelds(p('7S 7H 7D 8D 9D KC'), pipValue, { runs: false }).total).toBe(27);
    expect(bestMelds(p('7S 7H 7D 8D 9D KC'), pipValue, { sets: false }).total).toBe(24);
    expect(say(bestMelds(p('QH KH AH 2H'), pipValue, { aceHigh: true }).melds)).toEqual(['QH KH AH']);
  });

  it('agrees with brute force and never overlaps, on 2,000 random hands', () => {
    const brute = (cards: CardId[]): number => {
      const groups = [...findSets(cards), ...findRuns(cards)];
      const search = (left: CardId[], from: number): number => {
        let best = left.reduce((s, c) => s + pipValue(c), 0);
        for (let i = from; i < groups.length; i++) {
          if (groups[i]!.every((c) => left.includes(c))) best = Math.min(best, search(left.filter((c) => !groups[i]!.includes(c)), i + 1));
        }
        return best;
      };
      return search(cards, 0);
    };
    let cur = { seed: 'hands', n: 0 };
    for (let i = 0; i < 2000; i++) {
      const d = deal(cur, freshDeck(), [7 + (i % 5)]);
      cur = d.cur;
      const hand = d.hands[0]!;
      const r = bestMelds(hand, pipValue);
      const all = [...r.melds.flat(), ...r.deadwood];
      expect(new Set(all).size).toBe(hand.length);
      expect(all).toHaveLength(hand.length);
      expect(r.total).toBe(r.deadwood.reduce((s, c) => s + pipValue(c), 0));
      expect(r.melds.every((m) => meldKind(m) !== null)).toBe(true);
      expect(r.total).toBe(brute(hand));
    }
  });

  it('is quick on fourteen tangled cards', () => {
    const hand = p('4S 5S 6S 7S 4H 5H 6H 7H 4D 5D 6D 7D 4C 5C');
    bestMelds(hand, pipValue);
    const times = Array.from({ length: 15 }, () => {
      const t = performance.now();
      bestMelds(hand, pipValue);
      return performance.now() - t;
    }).sort((a, b) => a - b);
    expect(times[7]).toBeLessThan(5);
  });
});

describe('lay-offs', () => {
  it('extends runs step by step and completes sets', () => {
    const r = layoffs(p('6D 5D 10D KD 2C'), [p('7D 8D 9D'), p('KS KH KC')]);
    expect(r.laid.map((l) => [formatCards([l.card]), l.meld])).toEqual([['6D', 0], ['5D', 0], ['TD', 0], ['KD', 1]]);
    expect(formatCards(r.left)).toBe('2C');
    expect(say(r.melds)).toEqual(['5D 6D 7D 8D 9D TD', 'KS KH KC KD']);
  });

  it('prefers runs, so later cards can follow', () => {
    const r = layoffs(p('9D 8D'), [p('9S 9H 9C'), p('10D JD QD')]);
    expect(r.laid).toEqual([{ card: p('9D')[0], meld: 1 }, { card: p('8D')[0], meld: 1 }]);
    expect(r.left).toEqual([]);
  });

  it('respects the ends of a run and the size of a set', () => {
    expect(layoffs(p('AH'), [p('QH KH JH')]).laid).toEqual([]);
    expect(layoffs(p('AH'), [p('QH KH JH')], { aceHigh: true }).laid).toHaveLength(1);
    expect(layoffs(p('KH'), [p('AH 2H 3H')], { aceHigh: 'both' }).laid).toEqual([]);
    expect(layoffs(p('AH'), [p('2H 3H 4H')], { aceHigh: true }).laid).toEqual([]);
    expect(layoffs(p('7C X1'), [p('7S 7H 7D 7C')]).laid).toEqual([]);
    const onto = [p('9D 7D 8D')];
    layoffs(p('10D'), onto);
    expect(onto).toEqual([p('9D 7D 8D')]);
  });

  it('can arrange a hand around the other side of the table', () => {
    const hand = p('5S 5H 5D 6D 7D QC');
    const onto = [p('8D 9D 10D')];
    const r = bestMeldsAfterLayoffs(hand, onto, pipValue);
    expect(say(r.melds)).toEqual(['5S 5H 5D']);
    expect(r.laid.map((l) => formatCards([l.card]))).toEqual(['7D', '6D']);
    expect(r.total).toBe(10);
    expect(formatCards(r.deadwood)).toBe('QC');
    const plain = bestMelds(hand, pipValue);
    expect(say(plain.melds)).toEqual(['5D 6D 7D']);
    expect(plain.total).toBe(20);
    for (let i = 0; i < 20; i++) expect(bestMeldsAfterLayoffs(mix(hand, i), onto, pipValue)).toEqual(r);
  });

  it('is never worse than laying off after the plain best melds', () => {
    let cur = { seed: 'lay', n: 0 };
    for (let i = 0; i < 200; i++) {
      const d = deal(cur, freshDeck(), [10, 10]);
      cur = d.cur;
      const onto = bestMelds(d.hands[0]!, pipValue).melds;
      const plain = layoffs(bestMelds(d.hands[1]!, pipValue).deadwood, onto).left.reduce((s, c) => s + pipValue(c), 0);
      expect(bestMeldsAfterLayoffs(d.hands[1]!, onto, pipValue).total).toBeLessThanOrEqual(plain);
    }
  });
});

describe('discardOptions', () => {
  it('lists the best discard first', () => {
    const o = discardOptions(p('7S 7H 7D 8D 9D KC 2C'), pipValue);
    expect(o).toHaveLength(7);
    expect(formatCards([o[0]!.card])).toBe('KC');
    expect(o[0]!.total).toBe(16);
    expect(o.map((x) => x.total)).toEqual([...o.map((x) => x.total)].sort((a, b) => a - b));
  });
  it('breaks ties by giving up the dearer card', () => {
    const o = discardOptions(p('AS 2S 3S 4S'), pipValue).slice(0, 2);
    expect(o.map((x) => [formatCards([x.card]), x.total])).toEqual([['4S', 0], ['AS', 0]]);
  });
});
