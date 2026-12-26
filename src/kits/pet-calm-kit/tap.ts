// A double tap must not press two different things. When a tap swaps what sits under the thumb (Begin turns into
// Pause, Next brings up another card) the new button stays deaf for a moment.
import { useMemo, useRef } from 'react';
import { now } from '@/core/sdk';

export interface TapGuard {
  /** What is under the thumb has just changed. */
  arm(): void;
  /** True while a tap still belongs to what was there before. */
  closed(): boolean;
}

export function useTapGuard(ms: number, armed = false): TapGuard {
  const at = useRef<number | null>(null);
  if (at.current === null) at.current = armed ? now() : -Infinity;
  return useMemo(
    () => ({
      arm() {
        at.current = now();
      },
      // The shared clock may be corrected backwards: a guard armed "in the future" must not stay shut.
      closed: () => Math.abs(now() - (at.current as number)) < ms,
    }),
    [ms],
  );
}
