// Leaving a bite, a practice tide or the reveal returns to the screen it was opened from, without piling up history.
import { useEffect } from 'react';
import { back, go, link } from '@/core/nav';
import { MODULE } from './rules';

let hub = '';

/** Today and the shorelines call this: they are where bites are opened from. */
export function useHub(path: string): void {
  useEffect(() => {
    hub = path;
  }, [path]);
}
/** Forget the hub when the player leaves Tide Table. */
export function useHubReset(): void {
  useEffect(() => () => {
    hub = '';
  }, []);
}

export function toHub(path: string): void {
  if (hub === path) back();
  else go(link(MODULE, path), { replace: true });
}
