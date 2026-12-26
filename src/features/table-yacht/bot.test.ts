import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { botSpec, lookAhead, tables } from './bot';
import { BOXES, FIVE } from './points';
import type { Box } from './points';
import { emptyHand, game, openBoxes, totalOf } from './rules';
import type { Hand, YachtMove, YachtRules, YachtState } from './rules';

type BotLevel = (typeof BOT_LEVELS)[number];
const CLASSIC: YachtRules = { card: 'full', play: 'duel' };
const still = { now: () => 0 };
const steady = { blunderRate: 0, evalNoise: 0 };
const sober: BotSpec<YachtState, YachtMove> = { ...botSpec, levels: tuneLevels({ ripple: steady, swell: steady, surge: steady }) };
const at = (dice: string, rolls: Hand['rolls'], open: readonly Box[] = BOXES): YachtState => {
  const s = game.setup(CLASSIC, { seed: 'b', n: 0 }, { firstSeat: 0 });
  return { ...s, hands: [{ dice: [...dice].map(Number), rolls, kept: '00000' }, emptyHand()], cards: [BOXES.map((b) => (open.includes(b) ? null : 0)), s.cards[1]!] };
};
const best = (s: YachtState, level: BotLevel): string => game.encode!(decide(sober, s, 0, level, 'x', still).move);

describe('the odds', () => {
  it('cover every handful, and every row adds up to one', () => {
    const t = tables();
    expect([t.results.length, t.keeps.length, t.odds.reduce((n, pairs) => n + pairs.length, 0)]).toEqual([252, 462, 4368]);
    for (const pairs of t.odds) expect(pairs.reduce((sum, [, p]) => sum + p, 0)).toBeCloseTo(1, 12);
  });
  it('give five alike in three rolls 4.60 times in a hundred', () => {
    // nothing kept with two rolls to come after this one: one more average over the first throw
    const { odds, results, from } = tables();
    const kept = lookAhead([FIVE as Box], 2, (v) => (v === 50 ? 1 : 0));
    const chance = odds[0]!.reduce((sum, [r, p]) => sum + p * Math.max(new Set(results[r]).size === 1 ? 1 : 0, ...from[r]!.map((k) => kept[k]!)), 0);
    expect(chance).toBeCloseTo(0.046, 3);
  });
});

describe('the best move', () => {
  it.each(BOT_LEVELS.map((l) => [l]))('%s: the obvious ones', (level) => {
    expect(best(at('66662', 1), level)).toBe('r11110');
    expect(best(at('12345', 1), level)).toBe('s10');
    expect(best(at('55555', 1), level)).toBe('s11');
    expect(best(at('23455', 1), level)).toMatch(/^r111(10|01)$/);
  });
  it('Swell keeps a middling roll out of the good drawers', () => {
    expect(best(at('44421', 3), 'swell')).toBe('s3');
  });
  it('gives up Ones before Five alike', () => {
    for (const level of BOT_LEVELS) expect(best(at('12246', 3, [0, 11]), level)).toBe('s0');
  });
  it('asks for turns first, then rolls', () => {
    for (const level of BOT_LEVELS) {
      const s = game.setup(CLASSIC, { seed: 'b', n: 0 }, { firstSeat: 0 });
      expect(decide(botSpec, s, 1, level, 'x', still).move).toEqual({ t: 'turns' });
      expect(decide(botSpec, { ...s, pace: 'turns' }, 0, level, 'x', still).move).toEqual({ t: 'roll', keep: '00000' });
    }
  });
  it('says on its card what it does', () => {
    expect(levelCard(botSpec, 'ripple').facts).toEqual(expect.arrayContaining(['Never saves a good drawer for later.', 'Rolls the same fair dice as you.']));
    expect(levelCard(botSpec, 'surge').facts).toContain('Rolls the same fair dice as you.');
  });
});

/** One card per game: seat 0 alone, so nothing is wasted on an opponent. */
function solo(level: BotLevel, rules: YachtRules, seed: string, check?: (s: YachtState, m: YachtMove) => void): number {
  const seat: Seat = 0;
  let s: YachtState = { ...game.setup(rules, { seed, n: 0 }, { firstSeat: seat }), cards: [game.setup(rules, { seed, n: 0 }, { firstSeat: seat }).cards[0]!, BOXES.map(() => 0)] };
  s = { ...s, pace: 'turns', log: [] };
  for (let n = 0; openBoxes(s, seat).length > 0; n++) {
    s = { ...s, log: [] }; // keeps seat 0 to move
    const { move } = decide(botSpec, s, seat, level, `${seed}#${n}`, still);
    check?.(s, move);
    s = game.apply(s, move, seat).state;
  }
  return totalOf(s, seat);
}

describe('strength', () => {
  it('only ever plays legal moves', () => {
    for (const level of BOT_LEVELS) {
      let seen = 0;
      for (let g = 0; seen < 200; g++) {
        solo(level, CLASSIC, `legal-${g}`, (s, m) => {
          seen += 1;
          expect(game.legalMoves(s, 0)).toContainEqual(m);
        });
      }
    }
  }, 60_000);

  it('averages about 160, 203 and 237 over 500 cards', () => {
    const mean = (level: BotLevel): number => Array.from({ length: 500 }, (_, g) => solo(level, CLASSIC, `mean-${g}`)).reduce((a, b) => a + b, 0) / 500;
    const [ripple, swell, surge] = [mean('ripple'), mean('swell'), mean('surge')];
    console.info(`means: ripple ${ripple.toFixed(1)}, swell ${swell.toFixed(1)}, surge ${surge.toFixed(1)}`);
    expect(Math.abs(ripple - 160)).toBeLessThanOrEqual(10);
    expect(Math.abs(swell - 203)).toBeLessThanOrEqual(10);
    expect(Math.abs(surge - 237)).toBeLessThanOrEqual(10);
  }, 300_000);
});

describe('a practice match', () => {
  // core lets the Tide move whenever `toMove` allows it, before it waits for me: the same loop, without the timers
  it.each([[0], [1]] as [Seat][])('goes turn about when seat %i begins', (first) => {
    const [me, tide]: [Seat, Seat] = [0, 1];
    let s = game.setup(CLASSIC, { seed: `practice-${first}`, n: 0 }, { firstSeat: first });
    const order: Seat[] = [];
    for (let n = 0; game.toMove(s) !== null; n++) {
      const turn = game.toMove(s);
      if (n > 0) expect(turn).not.toBe('both');
      const seat = turn === 'both' || turn === tide ? tide : me;
      const { move } = decide(botSpec, s, seat, 'swell', `p#${n}`, still);
      s = game.apply(s, move, seat).state;
      if (move.t === 'score') order.push(seat);
    }
    expect(order).toEqual(Array.from({ length: 26 }, (_, i) => (i % 2 === 0 ? first : first === 0 ? 1 : 0)));
  });
});
