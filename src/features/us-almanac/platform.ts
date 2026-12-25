// The one file that leans on platform details this module does not own (spec 11.4).
import { useEffect, useMemo, useState } from 'react';
import { useFeatures, useShellRoute, type Feature } from '@/core/registry';
import { db, useConnection } from '@/core/sdk';
import { useWallet } from '@/core/services';

export const FEATURE = 'us-almanac';
export const NOTIFICATION_SETTINGS = '/settings/notifications';

/** Kit and platform collections this page waits for before it says that something is not there. Read-only. */
export const KIT_PROFILE = 'us-common-kit.profile';
const KIT_MARKS = 'us-common-kit.marks';
export const SETTINGS = ['core.mysettings', 'core.settings'] as const;
export const NUMBER_SOURCES = [KIT_PROFILE, KIT_MARKS] as const;

/** Bond level, or null while it is not known. */
export function useBondLevel(): number | null {
  const { level, loading } = useWallet();
  return loading || !Number.isFinite(level) ? null : level;
}

/**
 * True once every collection has been read from this phone and, when online, asked for once. Cached data shows
 * at once without this; it is for telling "nothing there" from "not heard from the server".
 */
export function useLoaded(colls: readonly string[]): boolean {
  const key = colls.join(' ');
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all(key.split(' ').map((coll) => db.load(coll))).then(() => live && setLoaded(key));
    return () => {
      live = false;
    };
  }, [key]);
  return loaded === key;
}

/** Quiet long enough that what is on this phone is what there is. */
export function useSettled(): boolean {
  return !useConnection().syncing;
}

/** Installed features by id, hidden ones left out. */
export function useInstalled(): ReadonlyMap<string, Feature> {
  const { features } = useFeatures();
  return useMemo(() => new Map(features.filter((f) => f.status !== 'hidden').map((f) => [f.id, f])), [features]);
}

/** Every game: anything on the Play or Adventure pillar. */
export function useGameIds(): string[] {
  const { features } = useFeatures();
  return useMemo(() => features.filter((f) => f.category === 'play' || f.category === 'adventure').map((f) => f.id), [features]);
}

export const useHasNotificationSettings = (): boolean => useShellRoute(NOTIFICATION_SETTINGS).match !== null;

/** Documents sibling features keep for this page to read (spec 4.8). Never written here. */
export const CONTRACTS = {
  questionDays: 'us-tide-question.days',
  chatTotals: ['us-chat.meta', 'totals'],
  rippleTotals: ['us-ripples.state', 'totals'],
} as const;
