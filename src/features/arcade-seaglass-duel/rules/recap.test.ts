import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/match/rng';
import { deserializeState, legalMoves } from '@/kits/arcade-seaglass-kit';
import { reduceSwap, setupDuel, type DuelState, type Pair } from './duel';
import { isUnseenTurn, metersBefore, planCatchUp, replayRecap } from './recap';
import { playBots } from './testkit';

const swap = (s: DuelState, n = 0): DuelState => reduceSwap(s, legalMoves(deserializeState(s.packed))[n], s.turnSeat);
const s0 = setupDuel(createRng('recap'));
const s1 = swap(s0);
const s2 = swap(s1);
const s3 = swap(s2);
const s4 = swap(s3);
const asIs = { replayUnseenTurn: false };

describe('the turn record', () => {
  it('starts on the first swap of a turn and grows with the second', () => {
    expect(s1.recap).toMatchObject({ seat: 0, turn: 1, before: s0.packed });
    expect(s1.recap?.moves).toHaveLength(1);
    expect(s2.recap).toMatchObject({ seat: 0, turn: 1, before: s0.packed });
    expect(s2.recap?.moves).toHaveLength(2);
    expect(s3.recap).toMatchObject({ seat: 1, turn: 2, before: s2.packed });
    expect(s3.recap?.gains).toHaveLength(1);
  });

  it('replays to exactly the stored board and meters in 100 bot matches', () => {
    for (let i = 0; i < 100; i++) {
      let turnStart: Pair = [0, 0];
      playBots('replay', i, {
        each: (s, before) => {
          if (before.swapsLeft === 2) turnStart = before.meters;
          if (s.swapsLeft === 1 || !s.recap) return;
          const again = replayRecap(s.recap, s.colours);
          expect(again.packed).toBe(s.packed);
          expect(again.swaps.map((r) => r.gain)).toEqual(s.recap.gains);
          expect(metersBefore(s.meters, s.recap.gains)).toEqual(turnStart);
        },
      });
    }
  }, 120_000);

  it('throws when a stored swap does not fit', () => {
    expect(() => replayRecap({ before: s0.packed, moves: [{ a: 0, b: 40 }] }, s0.colours)).toThrow();
  });
});

describe('catching up', () => {
  const recap = s2.recap!;

  it('does nothing when the shown board is the stored one', () => {
    expect(planCatchUp(s2.packed, s2, { replayUnseenTurn: true })).toEqual({ kind: 'none' });
  });
  it('shows a fresh board as it is', () => {
    expect(planCatchUp(null, s0, { replayUnseenTurn: true })).toEqual({ kind: 'adopt', packed: s0.packed });
  });
  it('plays a whole unseen turn on the first paint', () => {
    expect(planCatchUp(null, s2, { replayUnseenTurn: true })).toEqual({
      kind: 'play', from: s0.packed, moves: recap.moves, gains: recap.gains, seat: 0,
    });
  });
  it('shows the current board on a first paint in the middle of a turn', () => {
    expect(planCatchUp(null, s1, asIs)).toEqual({ kind: 'adopt', packed: s1.packed });
  });
  it('plays one live swap at a time', () => {
    expect(planCatchUp(s0.packed, s1, asIs)).toMatchObject({ kind: 'play', from: s0.packed, moves: s1.recap?.moves });
    expect(planCatchUp(s1.packed, s2, asIs)).toEqual({
      kind: 'play', from: s1.packed, moves: [recap.moves[1]], gains: [recap.gains[1]], seat: 0,
    });
  });
  it('plays two swaps that arrive together', () => {
    expect(planCatchUp(s2.packed, s4, asIs)).toMatchObject({ kind: 'play', from: s2.packed, moves: s4.recap?.moves, seat: 1 });
  });
  it('adopts when the shown board is not part of the last turn', () => {
    expect(planCatchUp(s0.packed, s4, asIs)).toEqual({ kind: 'adopt', packed: s4.packed });
    expect(planCatchUp('something else', s2, asIs)).toEqual({ kind: 'adopt', packed: s2.packed });
    const broken = { ...s2, recap: { ...recap, moves: [{ a: 0, b: 40 }, recap.moves[1]] } };
    expect(planCatchUp('something else', broken, asIs)).toEqual({ kind: 'adopt', packed: s2.packed });
  });
});

describe('an unseen turn', () => {
  it("is a complete turn of the other seat that was not watched here", () => {
    expect(isUnseenTurn(s2, 1, 0)).toBe(true);
    expect(isUnseenTurn(s2, 1, 1)).toBe(false);
    expect(isUnseenTurn(s2, 0, 0)).toBe(false);
    expect(isUnseenTurn(s2, null, 0)).toBe(false);
    expect(isUnseenTurn(s1, 1, 0)).toBe(false);
    expect(isUnseenTurn(s0, 1, 0)).toBe(false);
  });
});
