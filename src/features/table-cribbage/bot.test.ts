import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, moveKey, selfPlay, tuneLevels, type BotSpec } from '@/kits/table-bot-kit';
import { otherSeat, type BotLevel, type Seat } from '@/kits/table-core-kit';
import { parseCards, type CardId } from '@/kits/table-cards-kit';
import { botSpec, discardValues, policy } from './bot';
import { CLASSIC, game, type CribMove, type CribState } from './rules';
import { SLOTS, showScore } from './score';

const p = parseCards;
const one = (code: string): CardId => p(code)[0]!;
const still = { blunderRate: 0, evalNoise: 0 };
const sharp: BotSpec<CribState, CribMove> = { ...botSpec, levels: tuneLevels({ ripple: still, swell: still, surge: still }) };
const deal = (seed: string, firstSeat: Seat = 0, countIt = false): CribState => game.setup({ ...CLASSIC, countIt }, { seed, n: 0 }, { firstSeat });
const lay = (hand: string, away: string, cut: string, pile = ''): CribState => ({
  ...deal('x', 1), phase: 'play', turn: 0, hand: [p(hand), [-1, -1, -1, -1]], kept: [p(hand), [-1, -1, -1, -1]], laid: [p(away), [-1, -1]], cut: one(cut),
  turned: true, viewer: 0, pile: p(pile).map((c) => ({ c, by: 1 as Seat })),
});
const chosen = (s: CribState, level: BotLevel): string => moveKey(game, decide(sharp, s, 0, level, 'seed').move);

describe('the Tide', () => {
  it('only ever plays legal moves', { timeout: 120_000 }, () => {
    for (let i = 0; i < 200; i++) {
      const level = BOT_LEVELS[i % 3]!;
      let s = deal(`legal${i}`, (i % 2) as Seat, i % 4 === 0);
      for (let n = 0; s.dealNo === 1 && !s.over; n++) {
        const due = game.toMove(s);
        const seat: Seat = due === 'both' ? 1 : due!;
        const { move } = decide(botSpec, game.viewFor!(s, seat), seat, level, `${i}/${n}`);
        expect(game.legalMoves(s, seat).map(game.encode!)).toContain(game.encode!(move));
        s = game.apply(s, move, seat).state;
      }
    }
  });

  it('keeps the best average at Swell', () => {
    for (const seed of ['a', 'b', 'c']) {
      const six = deal(seed).hand[0];
      const averages = SLOTS.map(([i, j]) => {
        const keep = six.filter((_, k) => k !== i && k !== j);
        const cuts = Array.from({ length: 52 }, (_, c) => c).filter((c) => !six.includes(c));
        return cuts.reduce((sum, c) => sum + showScore(keep, c, false).pts, 0) / 46;
      });
      const move = decide(sharp, game.viewFor!(deal(seed), 0), 0, 'swell', 'x').move;
      const at = SLOTS.findIndex((s) => move.t === 'crib' && s.join() === move.slots.join());
      expect(averages[at]).toBeCloseTo(Math.max(...averages), 9);
    }
  });

  it('thinks of the crib at Surge only', () => {
    const six = p('5H 5D KS 9C 2D 8H');
    const fives = SLOTS.findIndex((s) => s.join() === '0,1');
    expect(discardValues(six, true, 'surge')[fives]! - discardValues(six, false, 'surge')[fives]!).toBeCloseTo(11.2);
    expect(discardValues(six, true, 'swell')).toEqual(discardValues(six, false, 'swell'));
  });

  it('makes 31 when nothing else pegs', () => {
    expect(chosen(lay('AS 4H 2D 9C', 'QC QS', '8S', 'TS KH 7D'), 'surge')).toBe('p:4H');
  });

  it('leads low rather than a five', () => {
    const s = lay('5H 4C 9S KD', 'AS JC', '8S');
    expect(chosen(s, 'swell')).toBe('p:4C');
    expect(chosen(s, 'surge')).toBe('p:4C');
  });

  it('counts honestly', () => {
    const s: CribState = { ...deal('c', 0, true), owes: [true, true], viewer: 1 };
    s.show = { dealNo: 0, dealer: 1, cut: 0, parts: [], max: [4, 9], before: [0, 0], pegged: [0, 0], tallyBefore: s.tally };
    expect(policy(s, game.legalMoves(s, 1), 1, 'ripple')).toEqual([{ move: { t: 'count', found: 9 }, score: 0 }]);
    expect(otherSeat(1)).toBe(0);
  });

  it('gets stronger level by level', { timeout: 120_000 }, () => {
    const r = selfPlay(botSpec, { games: 40, levels: ['surge', 'ripple'], rules: { target: 61, countIt: false }, seed: 'cribbage' });
    expect(r.wins[0]).toBeGreaterThanOrEqual(26);
  });

  it('says on its card what it leaves out', () => {
    expect(levelCard(botSpec, 'ripple').facts.join(' ')).toContain('whose crib');
    expect(levelCard(botSpec, 'surge').facts.join(' ')).not.toContain('whose crib');
  });
});
