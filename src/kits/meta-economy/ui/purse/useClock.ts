import { useEffect, useState } from 'react';
import { now } from '../../store';

/** Server time that re-renders once the next of these moments has passed (undo windows closing). */
export function useMoments(moments: readonly number[]): number {
  const [at, setAt] = useState(now);
  const next = Math.min(...moments.filter((moment) => moment > at));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setAt(now()), Math.max(0, next - now()) + 50);
    return () => clearTimeout(timer);
  }, [next]);
  return at;
}
