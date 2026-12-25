// Small hooks shared by the shell's screens.
import { useEffect, useMemo, useState } from 'react';
import { now, useDoc, usePartner, usePresence } from '@/core/sdk';
import { useFeatures, type Feature } from '@/core/registry';
import { useMutualOptIn, useRecentlyPlayed } from '@/core/services';
import { usePref } from '@/core/prefs';
import { mergeRecents, type Recent } from './logic/home';
import { UNSEEN } from './logic/places';

export const RECENTS_PREF = 'shell.recents';
export const SPICY_KEY = 'tier.spicy';
const NO_RECENTS: Recent[] = [];

/** The registry minus features this couple has not opened up: spicy ones need both partners' opt-in. */
export function useVisibleFeatures(): { features: Feature[]; loading: boolean } {
  const { features, loading } = useFeatures();
  const spicy = useMutualOptIn(SPICY_KEY).active;
  const visible = useMemo(() => (spicy ? features : features.filter((f) => f.contentTier !== 'spicy')), [features, spicy]);
  return { features: visible, loading };
}

/** Server time, refreshed every `everyMs` and whenever the app comes back to the foreground. */
export function useNow(everyMs = 60_000): number {
  const [value, setValue] = useState(() => now());
  useEffect(() => {
    const tick = () => setValue(now());
    const timer = window.setInterval(tick, everyMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [everyMs]);
  return value;
}

/** What was opened on this phone, merged with what either partner has played lately. Newest first. */
export function useRecents(): Recent[] {
  const [opened] = usePref<Recent[]>(RECENTS_PREF, NO_RECENTS);
  const played = useRecentlyPlayed(8);
  return useMemo(() => mergeRecents(opened, played.map((p) => ({ id: p.feature, at: p.lastPlayedAt }))), [opened, played]);
}

/** Is my partner here, as far as they want me to know? Someone on a quiet tide, or who hides their presence, is not. */
export function usePartnerHere(): { online: boolean; at: string | null } {
  const partner = usePartner();
  const { online, at } = usePresence();
  const float = useDoc<{ veil?: boolean }>('meta-home.float', partner?.id ?? null);
  const here = online && at !== UNSEEN && float.data?.veil !== true && !(partner !== null && float.loading);
  return useMemo(() => ({ online: here, at: here ? (at ?? null) : null }), [here, at]);
}
