import { useEffect, useRef } from 'react';

/** Calls `fn` once each time something that was there stops being there; never for something not there yet. */
export function useWhenGone(there: boolean, fn: () => void): void {
  const was = useRef(false);
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    if (was.current && !there) latest.current();
    was.current = there;
  }, [there]);
}
