// Leaving a run goes back to the lobby it was started from; after a deep link it opens the lobby in its place.

import { useCallback } from 'react';
import { useNav } from '@/core/nav';

/** How deep the lobby was in this tab's history when a play screen was opened from it. */
let lobbyDepth: number | null = null;

function depth(): number {
  const state = window.history.state as { ohDepth?: unknown } | null;
  return typeof state?.ohDepth === 'number' ? state.ohDepth : 0;
}

/** Open a play screen from the lobby. */
export function useOpen(): (path: string) => void {
  const nav = useNav();
  return useCallback((path: string) => {
    lobbyDepth = depth();
    nav.go(path);
  }, [nav]);
}

/** Back to the lobby, past anything opened in between (a results screen can lead straight into a challenge). */
export function useExit(): () => void {
  const nav = useNav();
  return useCallback(() => {
    const steps = lobbyDepth === null ? 0 : depth() - lobbyDepth;
    lobbyDepth = null;
    if (steps > 0) window.history.go(-steps);
    else nav.go('/', { replace: true });
  }, [nav]);
}
