// A board on screen: feeds finger moves through one reducer, keeps the animation key, and reports when it has settled.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { applyMove, botMove, legalMoves, sgRng, type Move, type MoveTally, type SgState, type Step, type SwapBoardProps } from '@/kits/arcade-seaglass-kit';
import { hudOf, joinSteps } from '../logic/hud';

export interface BoardStep<R> { run: R; steps: Step[]; tally: MoveTally; counted: boolean; }

interface Shown<R> {
  run: R;
  /** The board when nothing was moving last. */
  settled: SgState;
  steps: Step[] | undefined; key: number; busy: boolean;
}

export interface Board<R> {
  /** Already resolved while its cascade is still playing: save and play this one. */
  run: R;
  /** For showing only: score, goals and status land when the animation has finished. */
  hud: SgState;
  /** Steps are still playing. */
  busy: boolean;
  /** Always the latest board, even between two renders. */
  peek(): R;
  /** Put another board down without animation. */
  load(run: R): void;
  onMove(move: Move): void;
  /** Animate steps that somebody else made. */
  show(run: R, steps: Step[]): void;
  boardProps: Pick<SwapBoardProps, 'state' | 'steps' | 'stepsKey' | 'onMove' | 'onStepsDone'>;
}

export function useBoard<R extends { state: SgState }>(
  first: R | (() => R),
  /** null = the move is not accepted at all (the run is over). */
  apply: (run: R, move: Move) => BoardStep<R> | null,
  /** After each counted move, before its animation. */
  onCounted?: (step: BoardStep<R>) => void,
  /** The moves made here are lent ones: the count beside the board stays where it is. */
  free = false,
): Board<R> {
  const [shown, setShown] = useState<Shown<R>>(() => {
    const run = typeof first === 'function' ? first() : first;
    return { run, settled: run.state, steps: undefined, key: 0, busy: false };
  });
  const live = useRef(shown);
  const latest = useRef({ apply, onCounted });
  useEffect(() => { latest.current = { apply, onCounted }; });
  const waiting = useRef<Array<() => void>>([]);
  const put = useCallback((next: Shown<R>) => { live.current = next; setShown(next); }, []);

  // The board only sees what was rendered: two moves landing in one tick are joined, so the first cascade plays too.
  const handed = useRef(shown.key);
  useLayoutEffect(() => { handed.current = shown.key; }, [shown.key]);
  const toPlay = useCallback((next: Step[]): Step[] => {
    const now = live.current;
    return joinSteps(now.key === handed.current ? undefined : now.steps, next);
  }, []);

  const peek = useCallback(() => live.current.run, []);
  const load = useCallback((run: R) => put({ run, settled: run.state, steps: undefined, key: live.current.key + 1, busy: false }), [put]);
  const show = useCallback((run: R, steps: Step[]) => {
    const now = live.current;
    put({ run, settled: now.settled, steps: toPlay(steps), key: now.key + 1, busy: true });
  }, [put, toPlay]);
  const onMove = useCallback((move: Move) => {
    const now = live.current;
    const step = latest.current.apply(now.run, move);
    if (!step) return;
    put({ run: step.run, settled: now.settled, steps: toPlay(step.steps), key: now.key + 1, busy: true });
    if (step.counted) latest.current.onCounted?.(step);
  }, [put, toPlay]);

  const { run, settled, steps, key, busy } = shown;
  // Tied to the rendered board: when it comes to rest just as another move lands, that move is still to come.
  const onStepsDone = useCallback(() => {
    const now = live.current;
    if (now.key !== key) return;
    if (now.busy) put({ ...now, settled: now.run.state, busy: false });
    waiting.current.splice(0).forEach((wake) => wake());
  }, [put, key]);

  useSeam(peek, onMove, waiting);

  const hud = useMemo(() => hudOf(settled, run.state, free), [settled, run.state, free]);
  const boardProps = useMemo(
    () => ({ state: run.state, steps, stepsKey: key, onMove, onStepsDone }),
    [run.state, steps, key, onMove, onStepsDone],
  );
  return useMemo(() => ({ run, hud, busy, peek, load, show, onMove, boardProps }), [run, hud, busy, peek, load, show, onMove, boardProps]);
}

// ---------------------------------------------------------------- the dev-only seam of spec 11.3

interface Seam {
  autoplay(maxMoves?: number): Promise<void>;
  /** One counted move, the least useful one, so that a level in the middle of a check is not won by luck. */
  nudge(): Promise<void>;
  peek(): { movesLeft: number; score: number; status: SgState['status'] };
}
declare global {
  interface Window { __sgv?: Seam; }
}

/** Lets the two-phone scenario play a level the way a finger would. Not present in production builds. */
function useSeam<R extends { state: SgState }>(peek: () => R, onMove: (m: Move) => void, waiting: { current: Array<() => void> }): void {
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    let live = true;
    const play = (state: SgState, move: Move): Promise<void> => new Promise((resolve) => {
      waiting.current.push(resolve);
      onMove(move);
      if (peek().state === state) resolve();             // not accepted: the run is over
    });
    const seam: Seam = {
      peek: () => { const { movesLeft, score, status } = peek().state; return { movesLeft, score, status }; },
      nudge: async () => {
        const { state } = peek();
        if (state.status !== 'playing') return;
        const [least] = legalMoves(state).map((move) => ({ move, gain: applyMove(state, move).state.score })).sort((x, y) => x.gain - y.gain);
        if (least) await play(state, least.move);
      },
      autoplay: async (maxMoves = Number.POSITIVE_INFINITY) => {
        const rng = sgRng(Math.floor(Math.random() * 0xffffffff));
        for (let i = 0; live && i < maxMoves; i++) {
          const { state } = peek();
          const move = state.status === 'playing' ? botMove(state, rng, 1) : null;
          if (!move) return;
          await play(state, move);
        }
      },
    };
    window.__sgv = seam;
    return () => { live = false; if (window.__sgv === seam) delete window.__sgv; };
  }, [peek, onMove, waiting]);
}

/** Milliseconds of unpaused play, on top of what a restored run already had. */
export function useActiveClock(running: boolean, start = 0): { read(): number; reset(to?: number): void } {
  const total = useRef(start);
  const since = useRef<number | null>(null);
  useEffect(() => {
    if (!running) return undefined;
    since.current = performance.now();
    return () => {
      if (since.current !== null) total.current += performance.now() - since.current;
      since.current = null;
    };
  }, [running]);
  return useMemo(() => ({
    read: () => Math.round(total.current + (since.current === null ? 0 : performance.now() - since.current)),
    reset: (to = 0) => { total.current = to; if (since.current !== null) since.current = performance.now(); },
  }), []);
}
