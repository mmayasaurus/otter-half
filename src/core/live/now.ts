// "Are the two of us in a live session right now?" — for the shell's presence line and other quiet hints. A light
// entry of its own (`@/core/live/now`), so asking does not pull the live kit into the first download.
import { useSyncExternalStore } from 'react';

let joined = 0;
const subs = new Set<() => void>();

function change(by: number): void {
  const before = joined > 0;
  joined += by;
  if (joined > 0 !== before) for (const fn of [...subs]) fn();
}

/** For the live kit itself: counts one joined session until the returned function is called. */
export function enterLive(): () => void {
  let left = false;
  change(1);
  return () => {
    if (left) return;
    left = true;
    change(-1);
  };
}

/** True on this phone while a live session is joined with the partner in it (lobby, countdown or playing). */
export function isLiveNow(): boolean {
  return joined > 0;
}

function subscribe(fn: () => void): () => void {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

/** `isLiveNow()` as a hook. */
export function useLiveNow(): boolean {
  return useSyncExternalStore(subscribe, isLiveNow, () => false);
}
