// The launch parameters of the current screen (spec section 3), ready for the next route and for "Done".
import { useCallback } from 'react';
import { link, useNav } from '@/core/nav';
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

/** What Home passes along, so that "Done" knows it can step back to it. */
export const FROM_HOME = `?from=${encodeURIComponent(link('pet-checkin'))}`;

/** Whether an earlier screen of this app stands behind the current one (none after a cold deep link). */
function hasEarlier(): boolean {
  const state = window.history.state as { ohDepth?: unknown } | null;
  return typeof state?.ohDepth === 'number' && state.ohDepth > 0;
}

let doneAt = 0;
/** Whether "Done" was tapped a moment ago: Home puts a button in the very same place. */
export const justDone = (): boolean => Date.now() - doneAt < 1000;

export function useLaunch(): Launch {
  const nav = useNav();
  const from = nav.query.get('from');
  const item = parseItem(nav.query.get('item'));
  const done = useCallback(() => {
    doneAt = Date.now();
    const origin = parseFrom(from);
    const isScreen = /^(\/|%2f)/i.test(from ?? ''); // a bare module id names no screen
    // The flow replaces itself as it goes, so the screen it was opened from is one step back. Opening that screen
    // again would leave it in the history twice, and the first Back would seem to do nothing.
    if (origin && isScreen && hasEarlier()) nav.back();
    else if (origin && getFeature(origin.module)) nav.open(origin.module, origin.path, { replace: true });
    else nav.go('/', { replace: true });
  }, [from, nav]);
  return { item, query: carry(from, item), done };
}
