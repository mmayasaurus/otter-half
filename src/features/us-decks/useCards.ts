// The cards of some packs, fetched when a screen needs them and again once the connection is back.
import { useEffect, useState } from 'react';
import { useConnection } from '@/core/sdk';
import { prepare, useReady } from '@/kits/us-prompt-kit';
import { report } from './store';

/** `what` must keep its identity between renders. `missing`: they could not be fetched, and are not here yet. */
export function useCards(what: 'deck' | string[]): { ready: boolean; missing: boolean } {
  const ready = useReady(what);
  const { online } = useConnection();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (ready) return undefined;
    let live = true;
    prepare(what).then(() => live && setFailed(false), (e: unknown) => {
      if (!live) return;
      report('fetching the cards')(e);
      setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [ready, what, online]);
  return { ready, missing: failed && !ready };
}
