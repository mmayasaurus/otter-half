// Active time: runs while the board is in play, stands still while it is paused.
import { useCallback, useEffect, useMemo, useRef } from 'react';

export interface ActiveClock {
  read(): number;
  set(ms: number): void;
}

export function useClock(running: boolean): ActiveClock {
  const state = useRef<{ total: number; since: number | null }>({ total: 0, since: null });
  useEffect(() => {
    if (!running) return undefined;
    const s = state.current;
    s.since = performance.now();
    return () => {
      if (s.since !== null) s.total += performance.now() - s.since;
      s.since = null;
    };
  }, [running]);
  const read = useCallback(() => {
    const s = state.current;
    return Math.round(s.total + (s.since === null ? 0 : performance.now() - s.since));
  }, []);
  const set = useCallback((ms: number) => {
    const s = state.current;
    s.total = ms;
    if (s.since !== null) s.since = performance.now();
  }, []);
  return useMemo(() => ({ read, set }), [read, set]);
}
