// The Together profile store (spec 4.2) and the Raft numbers (spec 4.10).
import { useCallback, useMemo } from 'react';
import { db, now, useCollection, useDoc, type Json } from '@/core/sdk';
import { getPref, setPref, usePref } from '@/core/prefs';
import { usePeople } from './ctx';
import { tallyNumbers } from './momentRules';
import { COLL, NUMBERS_ID, PROFILE_ID, background } from './platform';
import { cleanPatch, readProfile, zoneDrift } from './profileRules';
import { deviceZone, zoneCity } from './zones';
import type { ProfilePatch, TogetherProfile, UsNumber } from './types';

export function currentProfile(): TogetherProfile {
  return readProfile(db.get<Partial<TogetherProfile>>(COLL.profile, PROFILE_ID)?.data);
}

export async function patchProfile(patch: ProfilePatch): Promise<void> {
  const clean = cleanPatch(patch);
  // Milestones wait for a date that has stood overnight (housekeeping.ts), so a change is stamped wherever it is made.
  if ('togetherSince' in clean && (clean.togetherSince ?? undefined) !== currentProfile().togetherSince) clean.sinceSetAt = now();
  if (Object.keys(clean).length) await db.merge(COLL.profile, PROFILE_ID, clean as { [key: string]: Json });
}

const save = (patch: ProfilePatch): void => background('saving the profile', patchProfile(patch));

/** The shared profile, live, and a patch function: `null` removes a field. */
export function useTogetherProfile(): [TogetherProfile, (patch: ProfilePatch) => void] {
  usePeople();
  const { data } = useDoc<Partial<TogetherProfile>>(COLL.profile, PROFILE_ID);
  const profile = useMemo(() => readProfile(data), [data]);
  return [profile, save];
}

export function useProfilePending(): boolean {
  return useDoc(COLL.profile, PROFILE_ID).doc?.pending ?? false;
}

/** Raft-wide totals: incremented fields plus one per keyed mark. Missing counters read 0. */
export function useUsNumbers(): Record<UsNumber, number> {
  usePeople();
  const { data } = useDoc<Partial<Record<UsNumber, number>>>(COLL.profile, NUMBERS_ID);
  const { docs } = useCollection<{ k: string }>(COLL.marks);
  return useMemo(() => tallyNumbers(data, docs.map((d) => d.data)), [data, docs]);
}

const KEPT_ZONE = 'us-common-kit.keptZone';

/** The "Your phone is on {city} time" question, or null when there is nothing to ask. */
export function useZoneDrift(): { tz: string; city: string; update(): void; keep(): void } | null {
  const { me } = usePeople();
  const [profile, patch] = useTogetherProfile();
  const [kept] = usePref<string | null>(KEPT_ZONE, null);
  const tz = zoneDrift(profile.places[me.id], deviceZone(), kept);
  const update = useCallback(() => {
    if (tz) patch({ places: { [me.id]: { tz } } });
  }, [tz, patch, me.id]);
  const keep = useCallback(() => {
    if (tz && getPref<string | null>(KEPT_ZONE, null) !== tz) setPref(KEPT_ZONE, tz);
  }, [tz]);
  return useMemo(() => (tz ? { tz, city: zoneCity(tz), update, keep } : null), [tz, update, keep]);
}
