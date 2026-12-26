import { useEffect, useState } from 'react';
import { now } from '@/core/sdk';

/** The server clock, re-read every `everyMs` while `on`. */
export function useTick(everyMs: number, on = true): number {
  const [at, setAt] = useState(now);
  useEffect(() => {
    if (!on) return;
    setAt(now());
    const timer = setInterval(() => setAt(now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs, on]);
  return at;
}
