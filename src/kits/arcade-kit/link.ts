// useVersusLink (spec 3.12): the React face of the live versus link.
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { now, usePresence } from '@/core/sdk';
import { useComfort, useKit } from './hooks';
import { LinkEngine, withControls } from './store/linkEngine';
import type { ArcadeGameId, VersusLink, VersusLinkOpts } from './types';

const noop = (): void => {};
const nothing = (): (() => void) => noop;

/** Not paired yet: a link that never starts. */
function idleLink<E, V>(gameId: ArcadeGameId, variantId: string, bestOf: 1 | 3 | 5): VersusLink<E, V> {
  return withControls<E, V>({
    status: 'idle', seed: 0, sharedNow: now, setReady: noop, send: noop, onEvent: () => noop, publishView: noop,
    finishRound: noop, rounds: [], series: { myWins: 0, partnerWins: 0, need: (bestOf + 1) / 2 }, rematch: noop, leave: noop,
  }, {
    gameId, variantId, versionsDiffer: false, partnerReady: false,
    freshSeries: noop, backToLobby: noop, continueSolo: noop, saveForLater: noop,
  });
}

/**
 * Two phones, two private boards, one seed: ready check, shared start, reliable events, mini-views and a best-of
 * series. Leaving the component leaves the link. One link per game may be mounted at a time.
 */
export function useVersusLink<E, V>(opts: VersusLinkOpts): VersusLink<E, V> {
  const { gameId, variantId, bestOf = 1, rulesVersion = 1, soloRuns = true } = opts;
  const { meId, partnerId } = useKit();
  const [comfort] = useComfort(gameId);
  const level = useRef(comfort);
  useEffect(() => {
    level.current = comfort;
  });
  const { online } = usePresence();

  const engine = useMemo(
    () => (meId && partnerId
      ? new LinkEngine<E, V>({ gameId, variantId, bestOf, rulesVersion, soloRuns, me: meId, partner: partnerId, comfort: () => level.current })
      : null),
    [meId, partnerId, gameId, variantId, bestOf, rulesVersion, soloRuns],
  );
  useEffect(() => {
    if (!engine) return undefined;
    engine.start();
    return () => engine.stop();
  }, [engine]);
  useEffect(() => {
    engine?.setPartnerOnline(online);
  }, [engine, online]);

  const idle = useMemo(() => idleLink<E, V>(gameId, variantId, bestOf), [gameId, variantId, bestOf]);
  return useSyncExternalStore(engine?.subscribe ?? nothing, () => engine?.get() ?? idle, () => idle);
}
