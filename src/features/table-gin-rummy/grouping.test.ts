import { describe, expect, it } from 'vitest';
import { formatCards, parseCards } from '@/kits/table-cards-kit';
import { VECTORS, position, readyToKnock } from './dev/positions';
import { arrange, knockPlan, makeMeld, reconcile, spokenHand, splitMeld, stripOf } from './grouping';
import { game } from './rules';

const cards = parseCards;
const text = (groups: number[][] | null): string[] | null => groups && groups.map(formatCards);
const HAND = '3H 3D 3C 4D 5D AS 2S TS JS QS';

describe('my own groups', () => {
  it('makes a meld and dissolves what is left too small', () => {
    const sets = [cards('3H 3D 3C'), cards('TS JS QS')];
    expect(text(makeMeld(sets, cards('4D 3D 5D')))).toEqual(['TS JS QS', '3D 4D 5D']);
    expect(makeMeld(sets, cards('3D 4D'))).toBeNull();
    expect(text(makeMeld([cards('3D 4D 5D 6D')], cards('3H 3D 3C')))).toEqual(['4D 5D 6D', '3H 3D 3C']);
  });
  it('splits only the group that holds every lifted card', () => {
    const groups = [cards('3H 3D 3C'), cards('TS JS QS')];
    expect(text(splitMeld(groups, cards('3H 3D')))).toEqual(['TS JS QS']);
    expect(splitMeld(groups, cards('3H TS'))).toBeNull();
    expect(splitMeld(groups, [])).toBeNull();
  });
  it('survives a hand that changes', () => {
    const groups = [cards('3D 4D 5D 6D'), cards('TS JS QS')];
    expect(text(reconcile(groups, cards('4D 5D 6D TS JS KC')))).toEqual(['4D 5D 6D']);
    const mine = arrange(cards(`${HAND} KC`), [cards('3D 4D 5D')]);
    expect(formatCards(mine.loose)).toBe('3H 3C AS 2S TS JS QS KC'); // a drawn card joins the loose ones
    expect(arrange(cards(HAND), null).total).toBe(9);
  });
});

describe('the number under the piles', () => {
  const at = (hands: string, phase: 'draw' | 'shed' = 'draw') => position({ hands: [hands, '8H 8S 8C KD KS QH 6D 2H 4H 5C'], phase });
  it('reads out ten cards', () => {
    expect(stripOf(at(HAND), 0, null, null)).toEqual({ total: 9, text: 'Unmatched 9', canKnock: false, tidy: null });
    expect(stripOf(at('7S 7H 7D 8D 9D KC'), 0, null, null).text).toBe('Unmatched 24');
  });
  it('promises the best of eleven, then what is left without the lifted card', () => {
    const s = at(`${HAND} KC`, 'shed');
    expect(stripOf(s, 0, null, null).text).toBe('Unmatched 9 at best · can knock');
    expect(stripOf(s, 0, null, cards('KC')[0]!).text).toBe('Unmatched 9 without the K♣ · can knock');
    expect(stripOf(s, 0, null, cards('TS')[0]!)).toMatchObject({ text: 'Unmatched 39 without the 10♠', canKnock: false });
  });
  it('offers to tidy when my groups are not the best', () => {
    const s = at(`${HAND} KC`, 'shed');
    expect(stripOf(s, 0, [cards('TS JS QS')], null)).toMatchObject({ total: 21, tidy: 9 });
    expect(stripOf(s, 0, [cards('TS JS QS'), cards('3D 4D 5D')], null).tidy).toBeNull();
  });
  it('says when nothing is left over', () => {
    expect(stripOf(readyToKnock('S5'), 0, null, null)).toMatchObject({ total: 0, text: 'All matched', canKnock: true });
  });
  it('reads my own masked view', () => {
    expect(stripOf(game.viewFor!(at(HAND), 0), 0, null, null).total).toBe(9);
  });
});

describe('the knock', () => {
  it('lets the best card go, or the one I chose', () => {
    const s = readyToKnock('S1');
    expect(knockPlan(s, 0, null)).toMatchObject({ move: { t: 'knock', card: cards('KH')[0] }, total: 4 });
    expect(knockPlan(s, 0, null, cards('4C')[0]!)).toMatchObject({ total: 10 });
    expect(knockPlan(s, 0, null, cards('7H')[0]!)).toBeNull();
    expect(knockPlan(s, 1, null)).toBeNull();
  });
  it('puts my groups down as I made them, and falls back to the best ones', () => {
    const s = position({ hands: [`${HAND} KC`, '8H 8S 8C KD KS QH 6D 2H 4H 5C'], phase: 'shed' });
    const mine = [cards('TS JS QS'), cards('3D 4D 5D')];
    expect(knockPlan(s, 0, mine)!.move).toEqual({ t: 'knock', card: cards('KC')[0], melds: mine });
    expect(knockPlan(s, 0, [cards('3H 3D 3C')])!.move).toEqual({ t: 'knock', card: cards('KC')[0] });
  });
});

it('speaks the hand', () => {
  expect(spokenHand(arrange(cards('7D 8D 9D 4S 4H 4C KC 2S'), null))).toBe(
    'Two melds: three fours; seven, eight, nine of diamonds. Unmatched: two of spades, king of clubs. Total 12.');
  expect(spokenHand(arrange(cards('KC 2S'), null))).toBe('No melds yet. Unmatched: two of spades, king of clubs. Total 12.');
  expect(VECTORS).toHaveLength(7);
});
