import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { deserializeState } from '../codec';
import { applyMove, createState } from '../engine';
import type { LevelDef, Move, MoveTally, SgState, Step } from '../types';
import type { SwapBoardProps } from './SwapBoard';

export interface RunTotals { bestChain: number; tiles: number; specialsMade: number; reshuffles: number; }
export interface SwapGame {
  state: SgState;
  /** Valid moves so far (a replay log). Starts empty again after `load`. */
  moves: Move[];
  lastTally?: MoveTally;
  totals: RunTotals;
  animating: boolean;
  /** applyMove plus the bookkeeping; returns the tally. */
  play(move: Move): MoveTally;
  /** Adopt a remote or stored board; with `steps` it is animated. */
  load(next: SgState | string, steps?: Step[]): void;
  restart(seed?: number): void;
  boardProps: Pick<SwapBoardProps, 'state' | 'steps' | 'stepsKey' | 'onMove' | 'onStepsDone'>;
}
export interface SwapGameOptions {
  initial?: SgState | string;
  /** After every valid move, as soon as the rules have resolved it (the animation is still to come). */
  onResolved?: (r: { move: Move; state: SgState; steps: Step[]; tally: MoveTally }) => void;
}

interface Run { state: SgState; steps?: Step[]; key: number; moves: Move[]; lastTally?: MoveTally; totals: RunTotals; animating: boolean; }
const NO_TOTALS: RunTotals = Object.freeze({ bestChain: 0, tiles: 0, specialsMade: 0, reshuffles: 0 });

const fresh = (state: SgState, key: number): Run => ({ state, key, moves: [], totals: NO_TOTALS, animating: false });
const adopt = (next: SgState | string): SgState => (typeof next === 'string' ? deserializeState(next) : next);

export function useSwapGame(level: LevelDef, seed: number, opts: SwapGameOptions = {}): SwapGame {
  const [run, setRun] = useState<Run>(() => fresh(opts.initial === undefined ? createState(level, seed) : adopt(opts.initial), 0));
  // `play` must see the board as it is this instant, not as of the last render: two quick swipes can land
  // between renders.
  const live = useRef(run);
  const latest = useRef({ level, seed, onResolved: opts.onResolved });
  useLayoutEffect(() => { latest.current = { level, seed, onResolved: opts.onResolved }; });
  const put = useCallback((next: Run) => { live.current = next; setRun(next); }, []);

  const play = useCallback((move: Move): MoveTally => {
    const now = live.current;
    const { state, steps, tally } = applyMove(now.state, move);
    if (!tally.valid) {
      put({ ...now, steps, key: now.key + 1, lastTally: tally, animating: true });
      return tally;
    }
    const t = now.totals;
    put({
      state, steps, key: now.key + 1, moves: [...now.moves, move], lastTally: tally, animating: true,
      totals: {
        bestChain: Math.max(t.bestChain, tally.chains), tiles: t.tiles + tally.cleared.length,
        specialsMade: t.specialsMade + tally.specialsMade.length, reshuffles: t.reshuffles + (tally.reshuffled ? 1 : 0),
      },
    });
    latest.current.onResolved?.({ move, state, steps, tally });
    return tally;
  }, [put]);

  const load = useCallback((next: SgState | string, steps?: Step[]) => {
    const state = adopt(next);
    const key = live.current.key + 1;
    put(steps?.length ? { ...live.current, state, steps, key, moves: [], animating: true } : { ...fresh(state, key), totals: live.current.totals });
  }, [put]);

  const restart = useCallback((again?: number) => {
    put(fresh(createState(latest.current.level, again ?? latest.current.seed), live.current.key + 1));
  }, [put]);

  const onStepsDone = useCallback(() => {
    if (live.current.animating) put({ ...live.current, animating: false });
  }, [put]);

  const onMove = useCallback((move: Move) => { play(move); }, [play]);
  const { state, steps, key, moves, lastTally, totals, animating } = run;
  const boardProps = useMemo(() => ({ state, steps, stepsKey: key, onMove, onStepsDone }), [state, steps, key, onMove, onStepsDone]);
  return { state, moves, lastTally, totals, animating, play, load, restart, boardProps };
}
