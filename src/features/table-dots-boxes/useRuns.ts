// Waiting inside an animation that may be cut short. When the shell moves on, or the View goes away, the run is
// stopped: its wait ends at once and no timer is left behind.
import { useEffect, useMemo, useRef } from 'react';

export interface Run {
  readonly stopped: boolean;
  /** Resolves after `ms`; with `orSettled` also as soon as the grid says it has finished drawing. */
  wait(ms: number, orSettled?: boolean): Promise<void>;
}
interface Running extends Run { stop(): void; settled(): void }

export function newRun(): Running {
  let stopped = false;
  let settles = false;
  let end: (() => void) | null = null;
  return {
    get stopped() {
      return stopped;
    },
    stop() {
      stopped = true;
      end?.();
    },
    settled() {
      if (settles) end?.();
    },
    wait(ms, orSettled = false) {
      if (stopped) return Promise.resolve();
      return new Promise((resolve) => {
        const timer = setTimeout(() => end?.(), ms);
        settles = orSettled;
        end = () => {
          clearTimeout(timer);
          end = null;
          resolve();
        };
      });
    },
  };
}

/** `begin()` starts a run and stops the one before; a run also stops when `playing` becomes null. */
export function useRuns(playing: unknown): { begin(): Run; settled(): void } {
  const current = useRef<Running | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    if (!playing) current.current?.stop();
  }, [playing]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => !mounted.current && current.current?.stop()); // development remounts every effect once
    };
  }, []);
  return useMemo(() => ({
    begin() {
      current.current?.stop();
      current.current = newRun();
      return current.current;
    },
    settled: () => current.current?.settled(),
  }), []);
}
