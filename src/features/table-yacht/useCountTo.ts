import { useEffect, useRef, useState } from 'react';

const STEP_MS = 40;

/** Counts from the last number to this one. With `ms` 0 it simply is the new number. */
export function useCountTo(value: number, ms: number): number {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  at.current = shown;
  useEffect(() => {
    const from = at.current;
    if (from === value) return;
    if (ms <= 0) {
      setShown(value);
      return;
    }
    const steps = Math.max(1, Math.round(ms / STEP_MS));
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      setShown(n >= steps ? value : Math.round(from + ((value - from) * n) / steps));
      if (n >= steps) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [value, ms]);
  return ms <= 0 ? value : shown;
}
