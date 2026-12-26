// Active time on a note (spec 4.5): only while the screen is visible and somebody has touched it in the last minute.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { SAVE_TIME_EVERY_MS } from './rules';

const IDLE_AFTER_MS = 60_000;
const TICK_MS = 1_000;

export interface ActiveTime { touch(): void; total(): number }

/** `saved` is read once: mount the hook after the stored time is known. */
export function useActiveTime(saved: number, running: boolean, save: (ms: number) => void): ActiveTime {
  const state = useRef({ base: saved, extra: 0, stored: saved, touched: 0, last: 0 });
  const latest = useRef({ save, running });
  useEffect(() => {
    latest.current = { save, running };
  });

  const count = useCallback((): void => {
    const s = state.current;
    const t = performance.now();
    if (latest.current.running && document.visibilityState === 'visible' && t - s.touched < IDLE_AFTER_MS) {
      s.extra += Math.min(t - s.last, TICK_MS * 2);
    }
    s.last = t;
  }, []);
  const total = useCallback((): number => {
    count();
    return Math.round(state.current.base + state.current.extra);
  }, [count]);

  useEffect(() => {
    const s = state.current;
    s.touched = s.last = performance.now();
    const store = () => {
      const ms = total();
      if (!latest.current.running || ms - s.stored < TICK_MS) return;
      s.stored = ms;
      latest.current.save(ms);
    };
    const tick = setInterval(() => {
      count();
      if (s.base + s.extra - s.stored >= SAVE_TIME_EVERY_MS) store();
    }, TICK_MS);
    const onHide = () => {
      if (document.visibilityState === 'hidden') store();
      else s.last = performance.now();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onHide);
      store();
    };
  }, [count, total]);

  return useMemo(() => ({
    touch: () => {
      count();
      state.current.touched = performance.now();
    },
    total,
  }), [count, total]);
}
