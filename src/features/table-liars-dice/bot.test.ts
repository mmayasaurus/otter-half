import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard } from '@/kits/table-bot-kit';
import { HIDDEN } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { TEMPER, atLeast, botSpec, exactly, weigh } from './bot';
import { CLASSIC, game } from './rules';
import type { Face, LiarMove, LiarState } from './rules';

/** Same dice every run. */
function dice(seed: number): (k: number) => number {
  let x = seed;
  return (k) => {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
    return (x >>> 8) % k;
  };
}
function positions(n: number): LiarState[] {
  const pick = dice(11);
  return Array.from({ length: n }, (_, i) => {
    let s = game.setup(i % 2 ? CLASSIC : { ...CLASSIC, dice: 3 }, { seed: `p${i}`, n: 0 }, { firstSeat: (i % 2) as Seat });
    for (let left = pick(14); left > 0; left--) {
      const moves = game.legalMoves(s, s.turn);
      const next = game.apply(s, pick(3) ? moves[pick(Math.min(6, moves.length))]! : moves[moves.length - 1]!, s.turn).state;
      if (next.over) break;
      s = next;
    }
    return s;
  });
}
const table = (mine: number[], bid?: { q: number; f: Face }): LiarState => ({
  ...game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 }), cups: [mine, Array<number>(5).fill(HIDDEN)], bids: bid ? [{ s: 1, ...bid }] : [],
});
/** Surge without its bluffs, noise or slips. */
const best = (s: LiarState): LiarMove =>
  weigh(s, game.legalMoves(s, 0), 0, { ...TEMPER.surge, bluff: 0 }, () => 0.5).reduce((a, b) => (b.score > a.score ? b : a)).move;

describe('the Tide', () => {
  it('counts chances properly', () => {
    expect(atLeast(5, 1 / 3, 0)).toBe(1);
    expect(atLeast(2, 0.5, 1)).toBeCloseTo(0.75);
    expect(atLeast(3, 1 / 6, 4)).toBe(0);
    expect([0, 1, 2, 3, 4, 5].reduce((sum, k) => sum + exactly(5, 1 / 3, k), 0)).toBeCloseTo(1);
  });
  it('doubts what is unlikely and raises on what it holds', () => {
    expect(best(table([3, 3, 5, 6, 6], { q: 4, f: 4 }))).toEqual({ t: 'lift' });
    expect(best(table([3, 3, 5, 6, 6], { q: 2, f: 3 })).t).toBe('bid');
    expect(best(table([1, 1, 2, 2, 4]))).toMatchObject({ t: 'bid', f: 2 });
  });
  it('only ever makes legal moves, the same one for the same seed', () => {
    for (const [i, s] of positions(200).entries()) {
      for (const level of BOT_LEVELS) {
        const { move } = decide(botSpec, s, s.turn, level, `s${i}`);
        expect(game.legalMoves(s, s.turn)).toContainEqual(move);
        expect(decide(botSpec, s, s.turn, level, `s${i}`).move).toEqual(move);
      }
    }
  }, 60_000);
  it('cannot be swayed by the dice it does not see', () => {
    for (const [i, s] of positions(60).entries()) {
      const rival: Seat = s.turn === 0 ? 1 : 0;
      const cups = [...s.cups] as [number[], number[]];
      cups[rival] = cups[rival].map((d) => (d % 6) + 1);
      for (const level of BOT_LEVELS) expect(decide(botSpec, { ...s, cups }, s.turn, level, `s${i}`).move).toEqual(decide(botSpec, s, s.turn, level, `s${i}`).move);
    }
  }, 60_000);
  it('says on its card what it does and does not know', () => {
    for (const level of BOT_LEVELS) expect(JSON.stringify(levelCard(botSpec, level))).toContain('sees only its own cup');
    expect(JSON.stringify(levelCard(botSpec, 'ripple'))).toContain('read anything into your bids');
  });
});
