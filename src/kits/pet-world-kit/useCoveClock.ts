// The Cove's clock as a hook: evaluated now, every five minutes, and whenever the app comes to the front again.
import { useEffect, useMemo, useState } from 'react';
import { now } from '@/core/sdk';
import { coveClock } from './clock';
import type { CoveClock, Hemisphere } from './types';

export const CLOCK_EVERY_MS = 5 * 60_000;

export function useCoveClock(hemisphere: Hemisphere): CoveClock {
  const [at, setAt] = useState(() => now());
  useEffect(() => {
    const tick = (): void => setAt(now());
    const front = (): void => {
      if (document.visibilityState !== 'hidden') tick();
    };
    const timer = setInterval(tick, CLOCK_EVERY_MS);
    document.addEventListener('visibilitychange', front);
    window.addEventListener('focus', front);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', front);
      window.removeEventListener('focus', front);
    };
  }, []);
  return useMemo(() => coveClock(new Date(at), hemisphere), [at, hemisphere]);
}
