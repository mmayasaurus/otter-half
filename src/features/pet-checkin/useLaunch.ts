// The launch parameters of the current screen (spec section 3), ready for the next route and for "Done".
import { useCallback } from 'react';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { carry, parseFrom, parseItem } from './parseFrom';

export interface Launch {
  /** the goal this check-in was started from */
  item: string | undefined;
  /** both parameters, ready to append to the next route */
  query: string;
  /** back to where this began, or to Home */
  done(): void;
}
export function useLaunch(): Launch {
  const nav = useNav();
  const from = nav.query.get('from');
  const item = parseItem(nav.query.get('item'));
  const done = useCallback(() => {
    const origin = parseFrom(from);
    if (origin && getFeature(origin.module)) nav.open(origin.module, origin.path, { replace: true });
    else nav.go('/', { replace: true });
  }, [from, nav]);
  return { item, query: carry(from, item), done };
}
