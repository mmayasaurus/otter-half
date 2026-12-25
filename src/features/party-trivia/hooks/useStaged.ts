import { useEffect, useState } from 'react';
import { useReducedMotion } from '@/core/fx';

/** Counts 0..total, one every `everyMs`. All at once under reduced motion or when `instant`. */
export function useStaged(total: number, everyMs: number, instant: boolean): number {
  const reduced = useReducedMotion();
  const [start] = useState(instant || reduced);
  const [shown, setShown] = useState(start ? total : 0);
  useEffect(() => {
    if (start || shown >= total) return;
    const timer = setTimeout(() => setShown((n) => n + 1), everyMs);
    return () => clearTimeout(timer);
  }, [start, shown, total, everyMs]);
  return start ? total : shown;
}
