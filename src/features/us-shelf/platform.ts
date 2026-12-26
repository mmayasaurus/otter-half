// The shelf's memory of my last visit, and two things of the SDK the home screen needs.
import { useEffect, useRef } from 'react';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { SETTING } from './actions';
import { useShelf } from './shelf';
import type { Item } from './types';

export { now, useSpace } from '@/core/sdk';

/** Is this from my partner and newer than my last visit? Leaving the shelf, or putting the phone away, ends a visit. */
export function useUnseen(): (item: Item) => boolean {
  const { partner } = useShelf();
  const [visitAt, setVisitAt] = useMySetting<number>(SETTING.visitAt, 0);
  const latest = useRef(setVisitAt);
  latest.current = setVisitAt;
  useEffect(() => {
    const since = Date.now();
    // Development mounts everything twice in a row; that is not a visit.
    const leave = (): void => { if (Date.now() - since > 700) void latest.current(now()); };
    const hidden = (): void => { if (document.visibilityState === 'hidden') leave(); };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      leave();
    };
  }, []);
  return (item) => partner !== null && item.createdBy === partner.id && item.createdAt > visitAt;
}
