// "At sea": the connection has been away for two seconds. One clock for the whole kit, so the banner, the tiles,
// the ranking and the sheets always change together, and a blip or a cold start never shows the offline look.
import { useSyncExternalStore } from 'react';
import { connection } from '@/core/sdk';

export const SEA_AFTER_MS = 2000;

export interface SeaWatch {
  get(): boolean;
  subscribe(fn: () => void): () => void;
}
export interface SeaPorts {
  online(): boolean;
  visible(): boolean;
  /** Calls back whenever either answer may have changed. */
  listen(fn: () => void): void;
}

export function createSeaWatch(ports: SeaPorts): SeaWatch {
  const listeners = new Set<() => void>();
  let sea = false;
  let started = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const set = (next: boolean): void => {
    if (next === sea) return;
    sea = next;
    listeners.forEach((fn) => fn());
  };
  const check = (): void => {
    const online = ports.online();
    // Phones drop the connection of an app in the background: only time spent looking at the screen counts.
    if (online || !ports.visible()) {
      clearTimeout(timer);
      timer = undefined;
      if (online) set(false);
      return;
    }
    if (sea || timer !== undefined) return;
    timer = setTimeout(() => {
      timer = undefined;
      set(true);
    }, SEA_AFTER_MS);
  };
  const start = (): void => {
    if (started) return;
    started = true;
    ports.listen(check);
    check();
  };
  return {
    get: () => {
      start();
      return sea;
    },
    subscribe: (fn) => {
      start();
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

const watch = createSeaWatch({
  online: () => connection.get().online,
  visible: () => typeof document === 'undefined' || document.visibilityState === 'visible',
  listen: (fn) => {
    connection.subscribe(fn);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', fn);
  },
});

/** For code outside React. */
export const isAtSea = watch.get;
export const useAtSea = (): boolean => useSyncExternalStore(watch.subscribe, watch.get, () => false);
