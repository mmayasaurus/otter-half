import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, selfPlay, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { botSpec, evaluate, order } from './bot';
import { CLASSIC, game, preview } from './rules';
import type { MancalaMove, MancalaState } from './rules';

const still = { now: () => 0 };
const fresh = (seeds: 3 | 4 | 6 = 4, first: Seat = 0): MancalaState => game.setup({ ...CLASSIC, seeds }, { seed: 'b', n: 0 }, { firstSeat: first });

function positions(count: number): MancalaState[] {
  let x = 11;
  const roll = (max: number): number => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return Math.floor((x / 2147483648) * max);
  };
  const out: MancalaState[] = [];
  while (out.length < count) {
    let s = fresh(([3, 4, 6] as const)[roll(3)], roll(2) as Seat);
    for (let left = roll(45); left > 0 && !s.over; left--) {
      const legal = game.legalMoves(s, s.turn);
      s = game.apply(s, legal[roll(legal.length)]!, s.turn).state;
    }
    if (!s.over) out.push(s);
  }
  return out;
}

const some = positions(200);

describe('the Tide', () => {
  it('counts both sides the same', () => {
    for (const s of some) expect(evaluate(s, 0) + evaluate(s, 1)).toBe(0);
    expect(evaluate({ ...fresh(), pits: [4, 4, 4, 4, 4, 4, 5, 4, 4, 4, 4, 4, 4, 2] }, 0)).toBe(300);
  });

  it('looks at extra turns first, then the biggest scoop, then the house nearest the store', () => {
    for (const s of some) {
      const moves = game.legalMoves(s, s.turn);
      const sorted = order(s, moves);
      expect(sorted).toHaveLength(moves.length);
      const looks = sorted.map((m) => preview(s, (m as Extract<MancalaMove, { t: 'sow' }>).house, s.turn)!);
      const rank = looks.map((p) => (p.to % 7 === 6 ? 1000 : p.scoop * 10) + (p.from % 7));
      expect(rank).toEqual([...rank].sort((a, b) => b - a));
    }
    const armed: MancalaState = { ...fresh(), swap: 'armed', first: 1 };
    expect(order(armed, game.legalMoves(armed, 0)).at(-1)).toEqual({ t: 'swap' });
  });

  it.each(BOT_LEVELS.map((level) => [level]))('%s only makes legal moves', (level) => {
    // the same plan with a node cap: legality does not depend on how deep it gets
    const spec: BotSpec<MancalaState, MancalaMove> = {
      ...botSpec, levels: tuneLevels({ ripple: { depth: 2 }, swell: { depth: 6, maxNodes: 1500 }, surge: { depth: 10, maxNodes: 1500 } }),
    };
    some.forEach((s, i) => {
      const { move } = decide(spec, s, s.turn, level, `legal-${i}`, still);
      expect(game.legalMoves(s, s.turn)).toContainEqual(move);
    });
  }, 60_000);

  it('opens well and follows up when it is not slipping on purpose', () => {
    const calm = { blunderRate: 0, evalNoise: 0 };
    const sharp: BotSpec<MancalaState, MancalaMove> = {
      ...botSpec, levels: tuneLevels({ ripple: { depth: 2, ...calm }, swell: { depth: 6, ...calm }, surge: { depth: 10, ...calm } }),
    };
    const first = decide(sharp, fresh(), 0, 'surge', 'open', still).move;
    expect(['3', '6']).toContain(game.encode!(first));
    const next = game.apply(fresh(), { t: 'sow', house: 2 }, 0).state;
    expect(game.encode!(decide(sharp, next, 0, 'surge', 'open', still).move)).toBe('6');
  }, 60_000);

  it('gets stronger with the level', () => {
    const { wins, unfinished } = selfPlay(botSpec, { games: 20, levels: ['swell', 'ripple'], rules: CLASSIC, seed: 'levels' });
    expect(unfinished).toBe(0);
    expect(wins[0]).toBeGreaterThanOrEqual(16);
  }, 120_000);

  it('describes itself for the new-match sheet', () => {
    for (const level of BOT_LEVELS) expect(levelCard(botSpec, level).facts.length).toBeGreaterThan(1);
  });
});
