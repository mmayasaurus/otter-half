import { useEffect, useSyncExternalStore } from 'react';
import { threadStore } from './thread';
import type { ThreadStore, ThreadView } from './thread';

const ROLLOVER_MS = 60_000;

/** The live thread and its store. Re-renders when messages or loading states change. */
export function useThread(): { view: ThreadView; store: ThreadStore } {
  const store = threadStore();
  const view = useSyncExternalStore(store.subscribe, store.getView);
  useEffect(() => {
    store.open();
    const timer = setInterval(() => store.keepCurrent(), ROLLOVER_MS);
    return () => clearInterval(timer);
  }, [store]);
  return { view, store };
}
