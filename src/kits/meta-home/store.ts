// A tiny external store: module-level state that both React and plain code read.
import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(cb: () => void): () => void;
  use(): T;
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
  };
}
