// The parameters of the current screen, and where "Done" goes. The one file that reads the address (spec 11.3).
import { useCallback, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { carry, parseFrom, parseItem } from './logic/params';

const depth = (): number => {
  const state = window.history.state as { ohDepth?: unknown } | null;
  return typeof state?.ohDepth === 'number' ? state.ohDepth : 0;
};
/** Where Home stands in the history of this visit, so that "Done" walks back to it instead of stacking another one. */
let homeAt: number | null = null;
export const atHome = (): void => {
  homeAt = depth();
};
export const newVisit = (): void => {
  homeAt = null;
};

export interface Launch {
  /** the goal this piece was started from */
  item: string | undefined;
  /** the path with `from` and `item` of this screen added */
  carry(path: string): string;
  /** the same without the goal, which this piece has already completed */
  carryOn(path: string): string;
  /** back to where this began, or to Home */
  done(): void;
}
export function useLaunch(): Launch {
  const nav = useNav();
  const from = nav.query.get('from');
  const done = useCallback(() => {
    const origin = parseFrom(from);
    const isScreen = /^(\/|%2f)/i.test(from ?? ''); // a bare module id names no screen
    if (origin && isScreen && depth() > 0) nav.back(); // the composer replaced itself, so its origin is one step back
    else if (origin && getFeature(origin.module)) nav.open(origin.module, origin.path, { replace: true });
    else if (homeAt !== null && homeAt < depth()) window.history.go(homeAt - depth());
    else nav.go('/', { replace: true });
  }, [from, nav]);
  return useMemo(() => ({ item: parseItem(nav.query.get('item')), carry: (path) => carry(path, nav.query), carryOn: (path) => carry(path, new URLSearchParams(from ? { from } : {})), done }), [nav, from, done]);
}
