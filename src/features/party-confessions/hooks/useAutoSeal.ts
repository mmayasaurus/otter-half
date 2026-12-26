// A finished answer seals itself after a short hold; any change starts the hold again (spec 3.3).
import { useEffect, useRef } from 'react';
import { AUTO_SEAL_MS } from '../config';

/** `answer` is undefined until the answer is complete. Returns true while the hold is running. */
export function useAutoSeal(answer: string | undefined, enabled: boolean, onSeal: () => void): boolean {
  const seal = useRef(onSeal);
  useEffect(() => { seal.current = onSeal; });
  useEffect(() => {
    if (!enabled || answer === undefined) return undefined;
    const id = setTimeout(() => seal.current(), AUTO_SEAL_MS);
    return () => clearTimeout(id);
  }, [answer, enabled]);
  return enabled && answer !== undefined;
}
