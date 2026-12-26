import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/match/rng';
import { applyMove, botMove, deserializeState, isLegalMove, sgRng } from '@/kits/arcade-seaglass-kit';
import { OWN_WEIGHT, THEIR_WEIGHT } from './constants';
import { duelBotMove, duelHint, gainOf, setupDuel, weightsFor } from './duel';
import { playBots } from './testkit';

const boards = Array.from({ length: 200 }, (_, i) => setupDuel(createRng(`bot-${i}`)));

describe('the practice otter', () => {
  it('weighs its own colours up and the other side down', () => {
    expect(weightsFor([[0, 2, 5], [1, 3, 4]], 1)).toEqual([THEIR_WEIGHT, OWN_WEIGHT, THEIR_WEIGHT, OWN_WEIGHT, OWN_WEIGHT, THEIR_WEIGHT]);
  });

  it('always makes a legal swap, at every level and from either seat', () => {
    for (const [i, s] of boards.slice(0, 60).entries()) {
      for (const level of ['easy', 'medium', 'hard'] as const) {
        expect(isLegalMove(deserializeState(s.packed), duelBotMove(s, (i % 2) as 0 | 1, level, sgRng(i)))).toBe(true);
      }
    }
  });

  it('washes more its own way than a bot that does not care about colours', () => {
    let weighted = 0;
    let plain = 0;
    for (const [i, s] of boards.entries()) {
      const sg = deserializeState(s.packed);
      const own = (skill: { glassWeight?: number[] }): number =>
        gainOf(applyMove(sg, botMove(sg, sgRng(i), 0.9, skill)).tally.byGlass, s.colours)[0];
      weighted += own({ glassWeight: weightsFor(s.colours, 0) });
      plain += own({});
    }
    expect(weighted).toBeGreaterThan(plain);
  });
});

describe('the hint', () => {
  it('is always the same for the same board, and legal', () => {
    for (const s of boards.slice(0, 40)) {
      const sg = deserializeState(s.packed);
      const hint = duelHint(sg, s.colours, 0)!;
      expect(duelHint(sg, s.colours, 0)).toEqual(hint);
      expect(isLegalMove(sg, hint)).toBe(true);
    }
  });
  it('is gone when the board is not being played', () => {
    const s = playBots('hint', 1);
    expect(duelHint({ ...deserializeState(s.packed), status: 'won' }, s.colours, 0)).toBeNull();
  });
});
