import { useEffect, useRef } from 'react';

/**
 * Runs `run(events)` when a new `playing` batch arrives and calls `onPlayed` exactly once: when the animation has
 * finished, when `run` throws or rejects, and on unmount. A View that does not animate passes no `run`.
 */
export function usePlayEvents<E>(playing: E[] | null, onPlayed: () => void, run?: (events: E[]) => Promise<void> | void): void {
  const latest = useRef({ onPlayed, run });
  latest.current = { onPlayed, run };
  const active = useRef<{ events: E[]; finish: () => void } | null>(null);
  const mounted = useRef(false);

  useEffect(() => {
    if (!playing) {
      active.current = null;
      return;
    }
    if (active.current?.events === playing) return; // development remounts every effect once
    let done = false;
    // The callback of THIS batch: one that arrives late then names a batch the shell has already left behind.
    const { onPlayed: played, run: animate } = latest.current;
    const finish = (): void => {
      if (done) return;
      done = true;
      played();
    };
    active.current = { events: playing, finish };
    const failed = (err: unknown): void => {
      console.warn('[table] a move could not be animated', err);
      finish();
    };
    try {
      const going = animate?.(playing);
      if (going) going.then(finish, failed);
      else finish();
    } catch (err) {
      failed(err);
    }
  }, [playing]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const left = active.current;
      if (left) queueMicrotask(() => !mounted.current && left.finish());
    };
  }, []);
}
