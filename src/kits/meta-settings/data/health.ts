// The tide pool: how this phone keeps its copy (spec 4.6).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { db, now, useConnection } from '@/core/sdk';
import { getPref, setPref, usePref } from '@/core/prefs';
import type { StorageHealthState } from '../types';
import { NotAvailableError } from '../recovery/unavailable';

/** When this phone was last fully in step with the server; LockerRuntime keeps it, to the minute. */
export const LAST_SYNC_PREF = 'locker.lastSync';
export const PERSIST_ASKED_PREF = 'locker.persistAsked';

export function noteSync(at = now()): void {
  if (at - getPref<number>(LAST_SYNC_PREF, 0) >= 60_000) setPref(LAST_SYNC_PREF, at);
}

interface Measured {
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
}

const UNKNOWN: Measured = { persisted: null, usageBytes: null, quotaBytes: null };

/** null for whatever this browser cannot tell. */
const orNull = <T,>(ask: () => Promise<T> | undefined): Promise<T | null> =>
  Promise.resolve().then(ask).then((v) => v ?? null, () => null);

export async function measureStorage(): Promise<Measured> {
  const s = navigator.storage as StorageManager | undefined;
  const [persisted, estimate] = await Promise.all([orNull(() => s?.persisted?.()), orNull(() => s?.estimate?.())]);
  return { persisted, usageBytes: estimate?.usage ?? null, quotaBytes: estimate?.quota ?? null };
}

/** "Sync now" stops looking busy after this long even if a write is still on its way. */
const SYNC_PATIENCE_MS = 10_000;

export function useStorageHealth(): StorageHealthState {
  const { online, pendingWrites } = useConnection();
  const [lastSync] = usePref<number>(LAST_SYNC_PREF, 0);
  const [measured, setMeasured] = useState(UNKNOWN);
  const measure = useCallback(async () => setMeasured(await measureStorage()), []);
  useEffect(() => {
    void measure();
  }, [measure]);

  return useMemo<StorageHealthState>(() => ({
    ...measured,
    photoCacheBytes: null,
    canAskToProtect: measured.persisted === false && typeof navigator.storage?.persist === 'function',
    lastSyncAt: lastSync || null,
    outbox: pendingWrites,
    online,
    async askToProtect() {
      const yes = (await orNull(() => navigator.storage?.persist?.())) === true;
      await measure();
      return yes;
    },
    async syncNow() {
      await Promise.race([db.flush(), new Promise((resolve) => setTimeout(resolve, SYNC_PATIENCE_MS))]);
      await measure();
    },
    // The platform offers neither yet, so their rows stay hidden (photoCacheBytes is null).
    clearPhotoCache: () => Promise.reject(new NotAvailableError('clearing cached photos')),
    refreshLocalCopy: () => Promise.reject(new NotAvailableError("refreshing this phone's copy")),
  }), [measured, lastSync, pendingWrites, online, measure]);
}
