import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import type { Nav } from '@/core/nav';

/** The screen of this feature that lies directly behind a reveal or the beach; it travels in the URL as `?from=`. */
export type Origin = 'hub' | 'shore';

export interface Ways {
  /** Undefined after a deep link: a notification, the feed, a game's results. */
  from?: Origin;
  /** From the hub: open a screen that comes back here. */
  enter(sub: string): void;
  /** Back to where I came from in one step, never by stacking a second hub on the history. */
  leave(): void;
  /** From a reveal: go to the beach. The reveal is over, so the beach takes its place in the history. */
  toShore(): void;
}

export function waysOf(nav: Pick<Nav, 'path' | 'query' | 'go' | 'back'>): Ways {
  const asked = nav.query.get('from');
  const from = asked === 'hub' || asked === 'shore' ? asked : undefined;
  return {
    from,
    enter: (sub) => {
      // Coming back should show the Today card, not the section a link once pointed at.
      if (nav.path !== '/') nav.go('/', { replace: true });
      nav.go(`${sub}?from=hub`);
    },
    leave: () => {
      if (from) nav.back();
      else nav.go('/', { replace: true });
    },
    toShore: () => {
      if (from === 'shore') nav.back();
      else nav.go(from ? '/shoreline?from=hub' : '/shoreline', { replace: true });
    },
  };
}

export function useWays(): Ways {
  const nav = useNav();
  return useMemo(() => waysOf(nav), [nav]);
}
