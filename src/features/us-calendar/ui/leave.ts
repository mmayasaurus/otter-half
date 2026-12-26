// Leaving a screen that may have been opened straight from a link. Without a way back inside the app, core's back()
// climbs to the parent path, and the parent of one day of a series is the series, which opens on one of its days again.
import { useMemo } from 'react';
import { useNav } from '@/core/nav';

/** How many screens of ours are behind this one. The router counts them in the history entry. */
function behind(): number {
  const state = window.history.state as { ohDepth?: unknown } | null;
  return typeof state?.ohDepth === 'number' ? state.ohDepth : 0;
}

export interface Leave {
  /** Back to where I came from, or to `fallback` when there is nothing behind this screen. */
  back(fallback: string): void;
  /** Back, landing on `path` instead of the screen that is there: it may show something that has just moved away. */
  backTo(path: string): void;
}

export function useLeave(): Leave {
  const nav = useNav();
  return useMemo(() => {
    const replace = (path: string): void => nav.go(path, { replace: true });
    return {
      back: (fallback) => (behind() > 0 ? nav.back() : replace(fallback)),
      backTo: (path) => {
        const here = behind();
        if (here === 0) return replace(path);
        const landed = (): void => {
          if (behind() >= here) return; // a closing sheet gave its own entry back; the screen is still to come
          window.removeEventListener('popstate', landed);
          replace(path);
        };
        window.addEventListener('popstate', landed);
        nav.back();
      },
    };
  }, [nav]);
}
