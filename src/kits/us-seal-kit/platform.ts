// The kit's few touch points with the SDK outside React rendering: who I am, a ready cache, honest error reports, and
// the hooks that turn connection and clock events into re-renders.
import { useCallback, useEffect, useReducer, useSyncExternalStore } from 'react';
import { connection, db, now, session } from '@/core/sdk';
import type { MemberId } from './types';
import { createSyncStore, type SyncStore } from './sync-logic';

export function myId(): MemberId {
  const id = session.get().me?.id;
  if (!id) throw new Error('us-seal-kit: this needs a signed-in Raft');
  return id;
}
export function partnerId(): MemberId | undefined {
  return session.get().partner?.id;
}

/** Resolves once the local cache of a collection has been read (milliseconds; never waits for the network). */
export async function cacheReady(collection: string): Promise<void> {
  if (!db.isLoading(collection)) return;
  await new Promise<void>((resolve) => {
    let off = (): void => {};
    const done = (): void => {
      off();
      resolve();
    };
    off = db.subscribe(collection, () => {
      if (!db.isLoading(collection)) done();
    });
    db.load(collection).then(done, done);
  });
}

/** For fire-and-forget writes: a refusal here is a programming mistake (bad id, oversized body), so say so loudly. */
export function report(what: string) {
  return (e: unknown): void => console.error(`[us-seal-kit] ${what} failed`, e);
}

export const isNamed = (e: unknown, name: string): boolean => e instanceof Error && e.name === name;

let syncStore: SyncStore | undefined;
const sync = (): SyncStore => (syncStore ??= createSyncStore({
  online: () => connection.get().online,
  onConnection: (cb) => connection.subscribe(cb),
  refresh: (collection) => db.refresh(collection),
}));

/** Is my copy of the collection known to be current? See sync-logic.ts. */
export function useSynced(collection: string): boolean {
  const watch = useCallback((cb: () => void) => sync().watch(collection, cb), [collection]);
  return useSyncExternalStore(watch, () => sync().isCurrent(collection));
}

const WAKE_MAX_MS = 12 * 3_600_000; // longer timers overflow or sleep with the phone; look again instead

/**
 * Re-renders once server time reaches `at`, and whenever the app comes back to the foreground. Put the returned value
 * in the dependencies of whatever is derived from the clock. It holds `at` itself as well as a counter: any other
 * render that happens after the moment but before the timer already sees a different `at`, which cancels the timer.
 */
export function useWakeAt(at: number | undefined): string {
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') bump();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
  useEffect(() => {
    if (at === undefined) return;
    const timer = setTimeout(bump, Math.min(WAKE_MAX_MS, Math.max(0, at - now()) + 20));
    return () => clearTimeout(timer);
  }, [at, tick]);
  return `${tick}:${at ?? ''}`;
}
