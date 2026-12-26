// Moving on after a write, but only while the player is still on the screen that started it. Without this, a slow
// connection pulls somebody back from wherever they have gone in the meantime.
import { useCallback, useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';

export function useArrive(): (path: string, opts?: { replace?: boolean }) => void {
  const nav = useNav();
  const here = useRef(true);
  const latest = useRef(nav);
  useEffect(() => {
    latest.current = nav;
  }, [nav]);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  return useCallback((path, opts) => {
    if (here.current) latest.current.go(path, opts);
  }, []);
}
