// Which Logbook the components show: the app's own, or one a demo hands in.
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import { logbook } from './instance';
import type { Logbook } from './logbook';
import type { World } from './world';

export const LogbookContext = createContext<Logbook>(logbook);
export const useLogbook = (): Logbook => useContext(LogbookContext);

/** The current picture, live. null while signed out. Loads the Logbook's collections on first use. */
export function useWorld(): World | null {
  const { core } = useLogbook();
  const world = useSyncExternalStore(core.subscribe, core.world, core.world);
  const who = world && `${world.who.spaceId}/${world.who.me}`;
  useEffect(() => {
    // A failed load is reported by the core and tried again by the next screen that asks.
    if (who) core.load().catch(() => undefined);
  }, [core, who]);
  return world;
}

/** Has everything been read from the cache at least once? */
export function useLoaded(): boolean {
  const { core } = useLogbook();
  return useSyncExternalStore(core.subscribe, core.loaded, core.loaded);
}
