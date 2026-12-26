import { describe, expect, it } from 'vitest';
import { decide, moveKey, selfPlay } from '@/kits/table-bot-kit';
import { HIDDEN } from '@/kits/table-core-kit';
import { formatCards, parseCards } from '@/kits/table-cards-kit';
import { botSpec, expected, scoreMoves, unseenCards } from './bot';
import { CLASSIC, game, gridStrokes } from './rules';
import type { GolfMove, GolfState } from './rules';

/** '??' is face down. */
function position(mine: string, theirs: string, pile: string, more: Partial<GolfState> = {}): GolfState {
  const grids: GolfState['grids'] = [parseCards(mine), parseCards(theirs)];
  return {
    ...game.setup(CLASSIC, { seed: 'bot', n: 0 }, { firstSeat: 0 }), grids, up: [grids[0].map((c) => c !== HIDDEN), grids[1].map((c) => c !== HIDDEN)],
    pile: parseCards(pile), stock: Array.from({ length: 30 }, () => HIDDEN), turns: 6, ...more,
  };
}
const best = (s: GolfState, level: 'ripple' | 'swell' | 'surge' = 'swell'): string => {
  const list = scoreMoves(s, game.legalMoves(s, 0), 0, level);
  return game.encode!(list.reduce((a, b) => (b.score > a.score ? b : a)).move);
};
const someTheirs = '5S ?? 9D ?? ?? ??';

describe('the arithmetic', () => {
  it('knows a fresh deck', () => {
    const s = position('?? ?? ?? ?? ?? ??', '?? ?? ?? ?? ?? ??', '');
    const u = unseenCards(s, true);
    expect(u.total).toBe(52);
    expect(u.mean).toBeCloseTo(71 / 13, 5);
    expect(unseenCards({ ...s, rules: { ...CLASSIC, jokers: true } }, true).total).toBe(54);
  });
  it('counts what lies face up, unless it is Ripple', () => {
    const s = position('QS ?? ?? ?? ?? ??', 'QH KD ?? ?? ?? ??', 'QD 4C', { held: parseCards('QC')[0]! });
    expect(unseenCards(s, true).total).toBe(46);
    expect(unseenCards(s, true).chance(parseCards('QS')[0]!)).toBe(0);
    expect(unseenCards(s, false).total).toBe(52);
  });
  it('agrees with the score once everything is known', () => {
    const cells = parseCards('2S 5H 9D 2H KC 9S');
    expect(expected(cells, unseenCards(position('?? ?? ?? ?? ?? ??', '?? ?? ?? ?? ?? ??', ''), true), 0, Infinity, 0)).toBe(gridStrokes(cells));
  });
});

describe('sensible play', () => {
  it('takes a queen that matches a lone queen', () => {
    for (const level of ['swell', 'surge'] as const) expect(best(position('QS ?? 4D ?? ?? ??', someTheirs, 'QH'), level)).toBe('t3');
  });
  it('puts its two first cards in different columns', () => {
    const s = game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 });
    const scores = scoreMoves(s, game.legalMoves(s, 0), 0, 'swell');
    expect(scores.filter((x) => x.score < 0).map((x) => game.encode!(x.move))).toEqual(['u03', 'u14', 'u25']);
  });
  it('picks the lowest expected total in the last turn', () => {
    // a six on the pile, and a held four: on the queen it saves the most
    const s = position('QS 5H ?? AC 5D ??', 'KD 4C 2S 2H KH AH', '6C', { held: parseCards('4S')[0]!, closer: 1 });
    expect(best(s)).toBe('s0');
    // with nothing to gain it lets the card go
    expect(best(position('AS 5H KD AC 5D KC', '7D 4C 2S 2H KH AH', '6C', { held: parseCards('9S')[0]!, closer: 1 }))).toBe('x');
  });
  it('never throws back a king while a ten-stroke card stands alone', () => {
    const held = parseCards('KS')[0]!;
    for (const mine of ['JS ?? 4D ?? ?? ??', 'QS 3H 4D 6C ?? ??', 'TS 7D ?? JC 2H 8S', '?? ?? QH ?? AD ??']) {
      for (const level of ['ripple', 'swell', 'surge'] as const) expect(best(position(mine, someTheirs, '9C 8D', { held }), level)[0]).toBe('s');
    }
  });
  it('Surge minds what it leaves behind', () => {
    const s = position('KS 3H 4D AC ?? ??', 'QS ?? 4C ?? ?? ??', '7C', { held: parseCards('QD')[0]! });
    const toss = (level: 'swell' | 'surge'): number => scoreMoves(s, [{ t: 'toss', flip: null }], 0, level)[0]!.score;
    expect(toss('surge')).toBeLessThan(toss('swell') - 10);
  });
});

describe('fair play', () => {
  it('cannot tell two worlds apart that look the same', () => {
    let s = game.setup(CLASSIC, { seed: 'golf-gold-25', n: 0 }, { firstSeat: 0 });
    for (const [seat, code] of [[0, 'u12'], [1, 'u34'], [0, 'd']] as const) s = game.apply(s, game.decode!(code), seat).state;
    // the same table with the hidden cards in another order
    const other: GolfState = { ...s, stock: [...s.stock].reverse(), grids: [s.grids[0], s.grids[1].map((c, i) => (s.up[1][i] ? c : s.stock[i]!))] };
    expect(formatCards(other.stock)).not.toBe(formatCards(s.stock));
    for (const level of ['ripple', 'swell', 'surge'] as const) {
      const [a, b] = [s, other].map((world) => decide(botSpec, game.viewFor!(world, 0), 0, level, 'seed').move as GolfMove);
      expect(moveKey(game, a!)).toBe(moveKey(game, b!));
    }
  });
});

describe('levels', () => {
  const games = 200;
  it.each([['surge', 'swell', 0.6], ['swell', 'ripple', 0.75]] as const)('%s has the better of %s', { timeout: 600_000 }, (strong, weak, share) => {
    const r = selfPlay(botSpec, { games, levels: [strong, weak], rules: CLASSIC, seed: 'golf-levels' });
    expect(r.unfinished).toBe(0);
    expect(r.wins[0] / games).toBeGreaterThanOrEqual(share);
  });
});
