// Helpers for this module's unit tests.
import { createRng } from '@/core/match/rng';
import { botMove, deserializeState, sgRng, sgSeed } from '@/kits/arcade-seaglass-kit';
import type { Move, MoveTally, SgState } from '@/kits/arcade-seaglass-kit';
import { createDuelRules, reduceSwap, setupDuel, weightsFor, type DuelEngine, type DuelRules, type DuelState } from './duel';

/** One bot match on the real engine. `each` sees every position after a swap. */
export function playBots(key: string, i: number, opts: { skill?: number; each?: (s: DuelState, before: DuelState) => void } = {}): DuelState {
  const rng = sgRng(sgSeed(key, i));
  let s = setupDuel(createRng(`${key}:${i}`));
  while (!s.over) {
    const move = botMove(deserializeState(s.packed), rng, opts.skill ?? 0.6, { glassWeight: weightsFor(s.colours, s.turnSeat) });
    const before = s;
    s = reduceSwap(s, move, s.turnSeat);
    opts.each?.(s, before);
  }
  return s;
}

const NO_TALLY: MoveTally = {
  valid: true, points: 0, cleared: [], byGlass: [0, 0, 0, 0, 0, 0], pointsByGlass: [0, 0, 0, 0, 0, 0], chains: 1, specialsMade: [],
  specialsUsed: [], sand: 0, barnacles: 0, untangled: 0, anchors: 0, currentShifted: false, reshuffled: false,
};

export const MOVE: Move = { a: 0, b: 1 };
/** The one swap the scripted engine refuses. */
export const BAD_MOVE: Move = { a: 5, b: 6 };

/** The rules on an engine whose swaps clear exactly what `script` says, in order; afterwards they clear nothing. */
export function scripted(script: ReadonlyArray<readonly number[]>): DuelRules {
  let turn = 0;
  const board = (n: number): SgState => ({ movesMade: n, status: 'playing' }) as SgState;
  const engine: DuelEngine = {
    createState: () => board(0),
    applyMove: (state) => ({ state: board(state.movesMade + 1), tally: { ...NO_TALLY, byGlass: [...(script[turn++] ?? NO_TALLY.byGlass)] } }),
    isLegalMove: (_state, move) => move.a !== BAD_MOVE.a,
    legalMoves: () => [MOVE],
    serializeState: (state) => `board-${state.movesMade}`,
    deserializeState: (text) => board(Number(text.slice(6))),
    botMove: () => MOVE,
  };
  return createDuelRules(engine);
}
