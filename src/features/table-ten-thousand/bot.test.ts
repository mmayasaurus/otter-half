import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, WIN, decide, levelCard, selfPlay, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import { botSpec, nerveOf, weigh, worthOfBank, worthOfRoll } from './bot';
import { CLASSIC, game } from './rules';
import type { TenMove, TenState } from './rules';

const still = { now: () => 0 };
const steady = { blunderRate: 0, evalNoise: 0 };
const sober: BotSpec<TenState, TenMove> = { ...botSpec, levels: tuneLevels({ ripple: steady, swell: steady, surge: steady }) };
const tray = (dice: number[], locked: boolean[], patch: Partial<TenState> = {}): TenState => ({
  ...game.setup(CLASSIC, { seed: 'b', n: 0 }, { firstSeat: 0 }), phase: 'pick', rollNo: 1, dice, locked, ...patch,
});
const NONE = [false, false, false, false, false, false];

describe('the Tide', () => {
  it.each(BOT_LEVELS.map((level) => [level]))('%s only makes legal moves', (level) => {
    for (let g = 0; g < 12; g++) {
      let s = game.setup({ ...CLASSIC, target: 2500 }, { seed: `legal-${g}`, n: 0 }, { firstSeat: 0 });
      for (let n = 0; n < 200 && !s.over; n++) {
        const { move } = decide(botSpec, s, s.turn, level, `${g}#${n}`, still);
        expect(game.legalMoves(s, s.turn)).toContainEqual(move);
        s = game.apply(s, move, s.turn).state;
      }
    }
  });

  it('banks from about 300 with one die left, 250 with two, 400 with three and 1,000 with four', () => {
    const from = (dice: number): number => {
      for (let basket = 50; ; basket += 50) if (worthOfBank(basket) >= worthOfRoll(basket, dice, 1)) return basket;
    };
    [300, 250, 400, 1000].forEach((near, i) => expect(Math.abs(from(i + 1) - near)).toBeLessThanOrEqual(50));
    expect(from(5)).toBeGreaterThan(3000);
    expect(from(6)).toBeGreaterThan(10_000);
  });

  it('weighs equal dice once, on the lowest slots', () => {
    const s = tray([5, 2, 5, 5, 1, 3], NONE);
    const keeps = weigh(s, game.legalMoves(s, 0), 0, 'swell').filter((c) => c.move.t === 'roll').map((c) => c.move.keep.join(''));
    expect(keeps.sort()).toEqual(['0', '02', '023', '0234', '024', '04', '4']);
  });

  it.each(BOT_LEVELS.map((level) => [level]))('%s takes a winning basket on the last turn', (level) => {
    const s = tray([1, 1, 5, 2, 3, 4], NONE, { final: 1, scores: [4900, 5050], opened: [true, true], pot: 0 });
    for (let k = 0; k < 40; k++) {
      const { move } = decide(botSpec, s, 0, level, `win-${k}`, still);
      const after = game.apply(s, move, 0).state;
      expect(after.over).toMatchObject({ kind: 'win', winner: 0 });
    }
    expect(weigh(s, [], 0, level).some((c) => c.score === WIN)).toBe(true);
  });

  it('rolls on when a bank would still trail', () => {
    const s = tray([5, 2, 2, 3, 4, 6], NONE, { final: 1, scores: [1000, 5050], opened: [true, true] });
    expect(decide(sober, s, 0, 'swell', 'x', still).move).toEqual({ t: 'roll', keep: [0] });
  });

  it('gives Surge a nerve that reads the score, the same both ways and within bounds', () => {
    const at = (mine: number, theirs: number): number => nerveOf(tray([1, 1, 1, 1, 1, 1], NONE, { scores: [mine, theirs] }), 0, 'surge');
    expect(at(2000, 2000)).toBe(1);
    expect(at(1000, 2000) - 1).toBeCloseTo(1 - at(2000, 1000));
    expect([at(0, 4950), at(4950, 0)]).toEqual([1.5, 0.6]);
  });

  it('says on its card what the levels do differently', () => {
    expect(levelCard(botSpec, 'ripple').facts).toContain('Banks early and rarely chases.');
    expect(levelCard(botSpec, 'surge').facts).toContain('Takes more risk when behind and less when ahead.');
  });

  it('Surge beats Ripple at least 65 times in a hundred', () => {
    const report = selfPlay(botSpec, { games: 400, levels: ['surge', 'ripple'], rules: CLASSIC, seed: 'strength', maxCommits: 2000 });
    expect(report.unfinished).toBe(0);
    expect(report.wins[0] / 400).toBeGreaterThanOrEqual(0.65);
  }, 120_000);
});
