// Re-rendering at the right moment: once at an instant, or on every minute boundary.
import { useEffect, useReducer, useState } from 'react';
import { now } from '@/core/sdk';

const MAX_TIMEOUT = 2_000_000_000;

/** Re-render once when now() passes `at` (epoch ms). Null: never. */
export function useRerenderAt(at: number | null | undefined): void {
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (at == null) return;
    const delay = at - now();
    if (delay <= 0) return;
    const timer = setTimeout(bump, Math.min(delay + 20, MAX_TIMEOUT));
    return () => clearTimeout(timer);
  }, [at, tick]);
}

/** Milliseconds from `at` to the next minute boundary (never 0). */
export const toNextMinute = (at: number): number => 60_000 - (((at % 60_000) + 60_000) % 60_000);

/** now(), refreshed on each minute boundary and when the app comes back to the foreground. */
export function useMinute(active = true): number {
  const [at, setAt] = useState(now);
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setAt(now());
        arm();
      }, toNextMinute(now()) + 10);
    };
    const onVisible = (): void => {
      if (document.visibilityState !== 'visible') return;
      setAt(now());
      arm();
    };
    setAt(now());
    arm();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active]);
  return at;
}
