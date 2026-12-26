// A tiny external store: module-level state that both React and plain code read.
import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(cb: () => void): () => void;
  use(): T;
  /** Draws again only when this part changes. `pick` must return a stored value, not build one. */
  usePart<P>(pick: (value: T) => P): P;
}

export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const subs = new Set<() => void>();
  const get = (): T => value;
  const subscribe = (cb: () => void): (() => void) => {
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  };
  return {
    get,
    subscribe,
    set(next) {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(value) : next;
      if (Object.is(resolved, value)) return;
      value = resolved;
      for (const cb of [...subs]) cb();
    },
    use: () => useSyncExternalStore(subscribe, get, get),
    usePart: (pick) => useSyncExternalStore(subscribe, () => pick(value), () => pick(value)),
  };
}
