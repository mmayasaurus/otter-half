// A double tap must not decide two things. When a tap changes what sits under the thumb, the new buttons stay deaf
// for a moment. (The calm kit guards its own step deck the same way, but does not export it.)
import { useEffect, useMemo, useRef } from 'react';
import { now } from '@/core/sdk';

const TAP_GUARD_MS = 400;

export interface TapGuard {
  /** What is under the thumb is on its way out: nothing more counts here for now. */
  arm(): void;
  /** True while a tap still belongs to what was there before. */
  closed(): boolean;
}

/** Closed for a moment from the first render on, and again whenever `shown` changes. */
export function useTapGuard(shown: string): TapGuard {
  const at = useRef<number | null>(null);
  if (at.current === null) at.current = now();
  useEffect(() => {
    at.current = now(); // counted from when it is really up: on a slow phone that is a while after the tap
  }, [shown]);
  return useMemo(
    () => ({
      arm() {
        at.current = now();
      },
      // The shared clock may be corrected backwards; a guard armed "in the future" must not stay shut.
      closed: () => Math.abs(now() - (at.current as number)) < TAP_GUARD_MS,
    }),
    [],
  );
}
