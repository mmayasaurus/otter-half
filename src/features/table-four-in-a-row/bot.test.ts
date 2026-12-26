import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard } from '@/kits/table-bot-kit';
import type { Seat } from '@/kits/table-core-kit';
import { botSpec, evaluate, order } from './bot';
import { coachLine, threatLine, threatsAgainst } from './coach';
import { COACH } from './content';
import { CLASSIC, game, type FourState } from './rules';

const play = (moves: string): FourState =>
  [...moves].reduce((s, m) => game.apply(s, game.decode!(m), s.turn).state, game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 }));

/** The same positions every time, none of them finished. */
function positions(n: number): FourState[] {
  let x = 7;
  const pick = (k: number): number => {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
    return (x >>> 8) % k;
  };
  return Array.from({ length: n }, () => {
    let s = play('');
    for (let left = pick(32); left > 0; left--) {
      const moves = game.legalMoves(s, s.turn);
      const next = game.apply(s, moves[pick(moves.length)]!, s.turn).state;
      if (next.over) break;
      s = next;
    }
    return s;
  });
}

describe('the Tide', () => {
  it('takes a win on the board at every level', () => {
    for (const level of BOT_LEVELS) expect(decide(botSpec, play('343434'), 0, level, 'win').move).toEqual({ t: 'drop', col: 3 });
  });
  it('always blocks one open three at Surge', () => {
    for (const seed of ['a', 'b', 'c']) expect(decide(botSpec, play('34343'), 1, 'surge', seed).move).toEqual({ t: 'drop', col: 3 });
  }, 60_000);
  it('only ever plays legal moves', () => {
    // no clock and shallow passes: legality does not depend on how long it thinks
    const quick = { ...botSpec, levels: { ...botSpec.levels, surge: { ...botSpec.levels.surge, maxNodes: 400 }, swell: { ...botSpec.levels.swell, maxNodes: 400 } } };
    for (const [i, s] of positions(200).entries()) {
      for (const level of BOT_LEVELS) expect(game.legalMoves(s, s.turn)).toContainEqual(decide(quick, s, s.turn, level, `s${i}`).move);
    }
  }, 120_000);
  it('judges a rack the same from both sides', () => {
    for (const s of positions(200)) expect(evaluate(s, 0) + evaluate(s, 1)).toBe(0);
    expect(evaluate(play('3'), 0)).toBeGreaterThan(0);
  });
  it('looks at the middle first', () => {
    const s = play('');
    expect(order(s, game.legalMoves(s, 0)).map((m) => m.col)).toEqual([3, 2, 4, 1, 5, 0, 6]);
  });
  it('says truthfully how strong each level is', () => {
    expect(levelCard(botSpec, 'ripple').facts.join(' ')).toContain('once in 4 moves');
    expect(levelCard(botSpec, 'surge').facts.join(' ')).toMatch(/8 steps.*Never slips on purpose/);
  });
});

describe('learner lines', () => {
  const me = (moves: string, seat: Seat = 0) => coachLine(play(moves), seat);
  it('start with the basics', () => {
    expect(me('')).toBe(COACH.lowest);
    expect(me('33')).toBe(COACH.middle);
  });
  it('point at a slant, and at a line that waits for its spot', () => {
    expect(me('011223233', 1)).not.toBe(COACH.slants);
    expect(me('0112232336')).toBe(COACH.slants); // 1-1, 2-2 and 3-3 are mine, 4-4 is open
    expect(me('10203010')).toBeNull();
    expect(me('60011225')).toBe(COACH.setUp);
  });
  it('mention a column that is nearly full', () => expect(me('3333316')).toBe('Column 4 has room for one more disc.'));
  it('rotate the two about the controls, and are quiet otherwise', () => {
    expect(me('01234560123', 1)).toBe(COACH.slide);
    expect(coachLine(play('3434343'), 1)).toBeNull();
  });
  it('see where the Tide would finish a line', () => {
    expect(threatsAgainst(play('34343'), 1)).toEqual([3]);
    expect(threatsAgainst(play('34343'), 0)).toEqual([]); // not their go
    expect(threatLine([3])).toBe('The Tide is one disc from a line. Column 4 stops it.');
    expect(threatLine([])).toBeNull();
    const open = play('26364'); // 3, 4 and 5 along the bottom: both ends are open
    expect(threatsAgainst(open, 1)).toEqual([1, 5]);
    expect(threatLine([1, 5])).toBe(COACH.threats);
  });
});
