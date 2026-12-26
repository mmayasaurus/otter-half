import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { deserializeState } from '../codec';
import { applyMove, createState } from '../engine';
import type { LevelDef, Move, MoveTally, SgState, Step } from '../types';
import type { SwapBoardProps } from './SwapBoard';

export interface RunTotals { bestChain: number; tiles: number; specialsMade: number; reshuffles: number; }
export interface SwapGame {
  /** The board as the rules have it: already resolved while the cascade is still playing. Save and play this one. */
  state: SgState;
  /**
   * The board as a HUD should tell it, for showing only: a swap is spent at once, but score, goals and `status`
   * land when the animation has finished, so the numbers never give a cascade away.
   */
  hud: SgState;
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

interface Run {
  state: SgState;
  /** The board when nothing was moving last. */
  settled: SgState;
  steps?: Step[]; key: number; moves: Move[]; lastTally?: MoveTally; totals: RunTotals; animating: boolean;
}
const NO_TOTALS: RunTotals = Object.freeze({ bestChain: 0, tiles: 0, specialsMade: 0, reshuffles: 0 });

const fresh = (state: SgState, key: number): Run => ({ state, settled: state, key, moves: [], totals: NO_TOTALS, animating: false });
const adopt = (next: SgState | string): SgState => (typeof next === 'string' ? deserializeState(next) : next);

/** What the HUD shows while `state` is still being acted out from `settled`. */
export function hudOf(settled: SgState, state: SgState): SgState {
  const spent = state.movesMade - settled.movesMade;
  if (settled === state || spent <= 0) return settled;
  return { ...settled, movesLeft: Math.max(0, settled.movesLeft - spent), currentIn: Math.max(0, settled.currentIn - spent) };
}

/** Two lists the board has not been handed yet, as the one list it will play. A refused swap is not worth waiting for. */
function chain(waiting: Step[] | undefined, next: Step[]): Step[] {
  return !waiting || waiting[0]?.t === 'invalid' ? next : [...waiting, ...next];
}

export function useSwapGame(level: LevelDef, seed: number, opts: SwapGameOptions = {}): SwapGame {
  const [run, setRun] = useState<Run>(() => fresh(opts.initial === undefined ? createState(level, seed) : adopt(opts.initial), 0));
  // `play` must see the board as it is this instant, not as of the last render: two quick swipes can land
  // between renders.
  const live = useRef(run);
  const latest = useRef({ level, seed, onResolved: opts.onResolved });
  useLayoutEffect(() => { latest.current = { level, seed, onResolved: opts.onResolved }; });
  const put = useCallback((next: Run) => { live.current = next; setRun(next); }, []);
  // The board only ever sees the run that was rendered. Moves that land in one tick (two updates from a partner,
  // two fast swipes) are therefore joined, so the first cascade is played too and the second starts where it ended.
  const handed = useRef(run.key);
  useLayoutEffect(() => { handed.current = run.key; }, [run.key]);
  const toPlay = useCallback((next: Step[]): Step[] => {
    const now = live.current;
    return chain(now.key === handed.current ? undefined : now.steps, next);
  }, []);

  const play = useCallback((move: Move): MoveTally => {
    const now = live.current;
    const { state, steps, tally } = applyMove(now.state, move);
    if (!tally.valid) {
      put({ ...now, steps: toPlay(steps), key: now.key + 1, lastTally: tally, animating: true });
      return tally;
    }
    const t = now.totals;
    put({
      state, settled: now.settled, steps: toPlay(steps), key: now.key + 1, moves: [...now.moves, move], lastTally: tally, animating: true,
      totals: {
        bestChain: Math.max(t.bestChain, tally.chains), tiles: t.tiles + tally.cleared.length,
        specialsMade: t.specialsMade + tally.specialsMade.length, reshuffles: t.reshuffles + (tally.reshuffled ? 1 : 0),
      },
    });
    latest.current.onResolved?.({ move, state, steps, tally });
    return tally;
  }, [put, toPlay]);

  const load = useCallback((next: SgState | string, steps?: Step[]) => {
    const state = adopt(next);
    const key = live.current.key + 1;
    if (steps?.length) put({ ...live.current, state, steps: toPlay(steps), key, moves: [], animating: true });
    else put({ ...fresh(state, key), totals: live.current.totals });
  }, [put, toPlay]);

  const restart = useCallback((again?: number) => {
    put(fresh(createState(latest.current.level, again ?? latest.current.seed), live.current.key + 1));
  }, [put]);

  const onMove = useCallback((move: Move) => { play(move); }, [play]);
  const { state, settled, steps, key, moves, lastTally, totals, animating } = run;
  const hud = useMemo(() => hudOf(settled, state), [settled, state]);
  // Tied to the rendered run: when the board comes to rest just as another move lands, that move is still to come.
  const onStepsDone = useCallback(() => {
    const now = live.current;
    if (now.animating && now.key === key) put({ ...now, settled: now.state, animating: false });
  }, [put, key]);
  const boardProps = useMemo(() => ({ state, steps, stepsKey: key, onMove, onStepsDone }), [state, steps, key, onMove, onStepsDone]);
  return { state, hud, moves, lastTally, totals, animating, play, load, restart, boardProps };
}
