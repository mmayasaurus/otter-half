import { describe, expect, it } from 'vitest';
import { botMove } from './bot';
import { applyMove, createState, replay } from './engine';
import { freePlayLevel, generateLevel } from './levels/generate';
import { sgRng, sgSeed } from './prng';
import { unsettled } from './testkit';
import type { LevelDef, Move, SgState, Step } from './types';

function play(def: LevelDef, seed: number, check?: (s: SgState) => void): { state: SgState; moves: Move[]; steps: Step[][] } {
  let state = createState(def, seed);
  const rng = sgRng(seed);
  const moves: Move[] = [];
  const steps: Step[][] = [];
  check?.(state);
  while (state.status === 'playing') {
    const move = botMove(state, rng, 0.6);
    const before = state.score;
    const r = applyMove(state, move);
    expect(r.tally.points).toBe(r.state.score - before);
    state = r.state;
    moves.push(move);
    steps.push(r.steps);
    check?.(state);
  }
  return { state, moves, steps };
}

const defFor = (n: number): LevelDef => (n % 4 === 0 ? freePlayLevel(n, 15) : generateLevel((n * 7) % 130, n));

describe('determinism', () => {
  it('replaying the moves of 100 bot games gives the same state, and the same game twice gives the same steps', { timeout: 120_000 }, () => {
    for (let n = 0; n < 100; n++) {
      const def = defFor(n);
      const one = play(def, n);
      expect(replay(def, n, one.moves)).toEqual(one.state);
      if (n % 5 === 0) expect(play(defFor(n), n)).toEqual(one);
    }
  });
  it('the board is settled after every move of 200 bot games', { timeout: 120_000 }, () => {
    for (let n = 0; n < 200; n++) play(defFor(n), 1000 + n, (s) => expect(unsettled(s)).toEqual([]));
  });
  it('replay refuses an invalid move', () => {
    expect(() => replay(freePlayLevel(1, 15), 1, [{ a: 0, b: 30 }])).toThrow(/replay move 0/);
  });
  it('seed hashing is pinned: changing it would change every board', () => {
    expect([sgSeed('sg', 1, 'v-001'), sgSeed('a', 'b'), sgSeed('ab'), sgSeed()]).toMatchInlineSnapshot(`
      [
        4105037093,
        921066986,
        1179135567,
        2166136261,
      ]
    `);
  });
});
