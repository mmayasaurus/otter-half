// The kit's few touch points with the SDK outside React rendering: who I am, a ready cache, honest error reports, and
// the hooks that turn connection and clock events into re-renders.
import { useEffect, useReducer, useState } from 'react';
import { db, now, session, useConnection } from '@/core/sdk';
import type { MemberId } from './types';
import { SETTLE_MS, initialSync, stepSync, syncDelay, type SyncState } from './sync-logic';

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

/** Is my copy of the collection known to be current? See sync-logic.ts. */
export function useSynced(collection: string): boolean {
  const { online, syncing } = useConnection();
  const [loadedColl, setLoaded] = useState<string | null>(null);
  const loaded = loadedColl === collection;
  const [state, setState] = useState<SyncState>(() => initialSync({ loaded: false, online, syncing, now: now() }));
  const [tick, bump] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let live = true;
    const done = (): void => {
      if (live) setLoaded(collection);
    };
    db.load(collection).then(done, done);
    return () => {
      live = false;
    };
  }, [collection]);

  useEffect(() => {
    const input = { loaded, online, syncing, now: now() };
    const next = stepSync(state, input);
    if (next !== state) setState(next);
    const wait = syncDelay(next, input);
    if (wait === undefined) return;
    const timer = setTimeout(bump, Math.min(wait + 5, SETTLE_MS + 50));
    return () => clearTimeout(timer);
  }, [loaded, online, syncing, state, tick]);

  return state.synced && online && loaded;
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
