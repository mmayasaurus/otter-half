// The one live instance of the two stores, and the hooks around them.
import { useMemo, useSyncExternalStore } from 'react';
import { now, useSession } from '@/core/sdk';
import { useInbox } from '@/core/notify';
import { createOfferStore } from './offers';
import { browserDevice, devicePrefs, sdkTransport } from './platform';
import { createPushStore } from './store';
import type { PushSnapshot } from './store';
import type { PushControls, PushOffer, PushSignal, PushState } from './types';

export const pushStore = createPushStore({ device: browserDevice, transport: sdkTransport, prefs: devicePrefs, now });
export const offerStore = createOfferStore({
  prefs: devicePrefs,
  now,
  state: () => pushStore.get().state,
  later: (fn, ms) => {
    setTimeout(fn, ms);
  },
});

/** The state right now, outside React (onboarding slots, launch routing). */
export function pushState(): PushState {
  return pushStore.get().state;
}

/** The icon badge: how many things from the partner need a tap. 0 clears it. No-op where unsupported. */
export function setBadge(count: number): void {
  pushStore.setBadge(count);
}

export function usePushSnapshot(): PushSnapshot {
  return useSyncExternalStore(pushStore.subscribe, pushStore.get, pushStore.get);
}

/** The push state of this phone and the three things that can be done about it. */
export function usePush(): PushControls {
  const { state } = usePushSnapshot();
  return useMemo(
    () => ({ state, ask: pushStore.ask, disable: pushStore.disable, healthCheck: pushStore.healthCheck }),
    [state],
  );
}

/** How many things from my partner need a tap, live: the in-app twin of the icon badge. */
export function useBadgeCount(): number {
  const meId = useSession().me?.id ?? '';
  const { waiting } = useInbox();
  return useMemo(() => waiting.filter((n) => n.from !== meId).length, [waiting, meId]);
}

export function usePushOffer(): PushOffer {
  const { chip } = useSyncExternalStore(offerStore.subscribe, offerStore.get, offerStore.get);
  return useMemo(() => ({ moment: chip ? 'first-turn' : null, open: offerStore.open, dismiss: offerStore.dismiss }), [chip]);
}

/** My own last delivery decisions, for the diagnostics screen. No titles, no bodies, never the partner's. */
export function recentSignals(): Promise<PushSignal[]> {
  return sdkTransport.signals();
}
