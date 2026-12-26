// Slow sums in small steps: the par of a Build game while nobody is waiting, the recap while somebody is.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { createAnalysis, createParRun, decodeMoves } from '@/kits/word-tiles-kit';
import type { GameAnalysis, ParRun, TileLexicon } from '@/kits/word-tiles-kit';
import type { RaftStored } from '../game/defs';
import { device } from './device';

export interface Par {
  par: number;
  lexVersion: string;
}
const idle = (run: () => void): (() => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(run, 50);
  return () => clearTimeout(id);
};
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Works out the par of a Build game that has none yet, one bot turn per idle moment. `peek` gives what is there,
 * `finish` hurries the rest along (a game must not end without one).
 */
export function usePar(o: { on: boolean; id: string; seed: number; lex: TileLexicon | null; dragging: RefObject<boolean> }): {
  peek(): Par | null;
  finish(): Promise<Par | null>;
} {
  const { on, id, seed, lex, dragging } = o;
  const run = useRef<ParRun | null>(null);
  const done = useRef<Par | null>(null);
  const hurried = useRef(false);

  const settle = useCallback(
    (words: TileLexicon): Par | null => {
      const par = run.current?.result();
      if (par === undefined) return done.current;
      done.current = { par, lexVersion: words.version };
      device.write('par', id, done.current);
      return done.current;
    },
    [id],
  );
  useEffect(() => {
    if (!on) device.clear('par', id);
    if (!on || !lex) return;
    let stop: () => void = () => undefined;
    let left = false;
    const step = (): void => {
      if (left || hurried.current || !run.current) return;
      if (dragging.current || document.hidden) {
        const id_ = setTimeout(step, 250);
        stop = () => clearTimeout(id_);
        return;
      }
      if (run.current.step()) stop = idle(step);
      else settle(lex);
    };
    void device.read<Par>('par', id).then((saved) => {
      if (left || done.current) return;
      if (saved && Number.isInteger(saved.par)) {
        done.current = saved;
        return;
      }
      run.current ??= createParRun(seed, lex);
      stop = idle(step);
    });
    return () => {
      left = true;
      stop();
    };
  }, [on, id, seed, lex, dragging, settle]);

  const finish = useCallback(async () => {
    if (done.current || !lex) return done.current;
    hurried.current = true;
    run.current ??= createParRun(seed, lex);
    while (run.current.step()) await breathe();
    return settle(lex);
  }, [lex, seed, settle]);
  return { peek: useCallback(() => done.current, []), finish };
}

/** Reviews a whole game, one move per breath. */
export function useAnalysis(): { progress: { done: number; total: number } | null; run(stored: RaftStored, lex: TileLexicon): Promise<GameAnalysis | null> } {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const run = useCallback(async (stored: RaftStored, lex: TileLexicon) => {
    const job = createAnalysis(stored.seed, stored.mode, decodeMoves(stored.log), lex);
    setProgress({ done: 0, total: job.total });
    await breathe();
    while (job.step()) {
      if (left.current) return null;
      setProgress({ done: job.done, total: job.total });
      await breathe();
    }
    setProgress(null);
    return left.current ? null : job.result();
  }, []);
  return { progress, run };
}
