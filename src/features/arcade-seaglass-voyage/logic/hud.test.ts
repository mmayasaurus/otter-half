import { describe, expect, it } from 'vitest';
import { VOYAGE_LEVELS, applyMove, botMove, createState, sgRng, type SgState } from '@/kits/arcade-seaglass-kit';
import { hudOf, joinSteps } from './hud';
import { helpMove } from './rescue';

const rng = sgRng(4);
const at = (n: number): SgState => createState(VOYAGE_LEVELS[n - 1], 21);

describe('hudOf', () => {
  it('spends the move at once and keeps the score back until the board rests', () => {
    const start = at(1);
    const { state } = applyMove(start, botMove(start, rng, 1)!);
    expect(state.score).toBeGreaterThan(0);
    const hud = hudOf(start, state);
    expect(hud).toMatchObject({ score: 0, movesLeft: start.movesLeft - 1, status: 'playing' });
    expect(hud.progress).toEqual(start.progress);
    expect(hudOf(state, state)).toBe(state);
  });
  it('does not show a finished level before its last cascade, nor the emptied move count', () => {
    const start = at(1);
    const won: SgState = { ...start, status: 'won', movesMade: start.movesMade + 1, movesLeft: 0, score: 9000 };
    expect(hudOf(start, won)).toMatchObject({ status: 'playing', score: 0, movesLeft: start.movesLeft - 1 });
  });
  it('leaves the count alone on a free move', () => {
    const start = at(1);
    const { state } = helpMove(start, botMove(start, rng, 1)!);
    expect(state.movesLeft).toBe(start.movesLeft);
    expect(hudOf(start, state, true).movesLeft).toBe(start.movesLeft);
  });
});

describe('joinSteps', () => {
  const swap = { t: 'swap', a: 0, b: 1 } as never;
  const no = { t: 'invalid', a: 0, b: 1, why: 'no-match' } as never;
  it('plays both lists in order and drops a refused swap', () => {
    expect(joinSteps(undefined, [swap])).toEqual([swap]);
    expect(joinSteps([swap], [swap, swap])).toHaveLength(3);
    expect(joinSteps([no], [swap])).toEqual([swap]);
  });
});
