import { describe, expect, it } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { BOT_LEVELS, decide, levelCard, selfPlay, type BotSpec } from '@/kits/table-bot-kit';
import { botSpec, evaluate, order } from './bot';
import { CLASSIC, encode, game, legalMoves, newState, position, type CkMove, type CkState } from './rules';

/** The same Tide without slips and noise, and without a clock. */
const clean: BotSpec<CkState, CkMove> = {
  ...botSpec,
  levels: {
    ripple: { ...botSpec.levels!.ripple, blunderRate: 0, evalNoise: 0 },
    swell: { ...botSpec.levels!.swell, blunderRate: 0, evalNoise: 0 },
    surge: { ...botSpec.levels!.surge, blunderRate: 0, evalNoise: 0 },
  },
};
const now = (): number => 0;
const best = (s: CkState, seat: Seat): string => encode(decide(clean, s, seat, 'swell', 'test', { now }).move);

/** Positions out of games of random moves; the generator is seeded, so they never change. */
function randomPositions(n: number): CkState[] {
  let r = 20260101;
  const next = (max: number): number => {
    r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff;
    return (r >> 8) % max;
  };
  const out: CkState[] = [];
  let s = newState(CLASSIC, 0);
  while (out.length < n) {
    const legal = legalMoves(s, s.turn);
    s = legal.length && next(60) ? game.apply(s, legal[next(legal.length)]!, s.turn).state : newState(CLASSIC, next(2) as Seat);
    if (!s.over) out.push(s);
  }
  return out;
}

describe('evaluate', () => {
  it('knows the three positions of the spec', () => {
    expect(evaluate(newState(CLASSIC, 0), 0)).toBe(0);
    expect(evaluate(position({ a: [1, 2, 3], b: [30, 31] }, 0), 0)).toBe(129);
    expect(evaluate(position({ A: [14], b: [31] }, 0), 0)).toBe(46);
  });
  it('is the same story from both sides, and upside down in Giveaway', () => {
    for (const s of randomPositions(300)) {
      expect(evaluate(s, 0) + evaluate(s, 1)).toBe(0);
      expect(evaluate({ ...s, rules: { capture: 'must', goal: 'lose' } }, 0) + evaluate(s, 0)).toBe(0);
    }
  });
});

describe('the Tide', () => {
  it('looks at big captures first', () => {
    const s = position({ a: [1, 12], b: [6, 15, 16, 32] }, 0);
    expect(order(s, legalMoves(s, 0).reverse()).map(encode)).toEqual(['1x10x19', '12x19']);
  });
  it('takes two when it can', () => {
    expect(best(position({ a: [1, 12], b: [6, 15, 16, 32] }, 0), 0)).toBe('1x10x19');
  });
  it('gives one to take three', () => {
    const s = { ...position({}, 0), cells: 'a...aa....aabb.......b.....bb.bb' };
    expect(best(s, 0)).toBe('6-9');
    const bait = game.apply(s, { path: [6, 9] }, 0).state;
    expect(legalMoves(bait, 1).map(encode)).toEqual(['13x6']);
    expect(legalMoves(game.apply(bait, { path: [13, 6] }, 1).state, 0).map(encode)).toContain('1x10x17x26');
  });
  it('always finds a legal move', () => {
    const positions = randomPositions(200);
    // the two quick levels everywhere; Surge, which thinks longest, on every tenth
    for (const level of BOT_LEVELS) {
      positions.forEach((s, i) => {
        if (level === 'surge' && i % 10) return;
        const { move } = decide(botSpec, s, s.turn, level, `legal:${i}`);
        expect(legalMoves(s, s.turn).map(encode)).toContain(encode(move));
      });
    }
  }, 240_000);
  it('Swell beats Ripple in nine of ten', () => {
    const r = selfPlay(botSpec, { games: 10, levels: ['swell', 'ripple'], rules: CLASSIC, seed: 'ck-levels' });
    expect(r.wins[0]).toBeGreaterThanOrEqual(9);
  }, 300_000);
  it('says honestly how it plays', () => {
    for (const level of BOT_LEVELS) expect(levelCard(botSpec, level).facts.length).toBeGreaterThan(1);
  });
});
