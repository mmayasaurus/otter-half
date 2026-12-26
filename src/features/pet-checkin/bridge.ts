// The seams with other modules (spec 11.3). Nothing here may ever block or break a check-in.
import { lazy } from 'react';
import { CoveError, logCare, markGentleDay as kitMarkGentleDay, setSky, undoCare } from '@/kits/pet-cove-kit';
import type { CareItem, CareResult } from '@/kits/pet-cove-kit';
import { quietGoalIds } from './goals';
import type { SeaState } from './types';

const GENTLE_WAIT_MS = 1500;

/** The kit's own sky feeds the Cove scene and lasts until midnight; ours is the 12-hour document. */
export async function publishSky(state: SeaState | null): Promise<void> {
  try {
    await setSky(state);
  } catch (error) {
    console.warn('[pet-checkin] the Cove scene did not take the sky', error);
  }
}

/** Private to me: the rest of today earns a little extra Warmth. Waits at most 1.5 s. */
export async function markGentleDay(): Promise<void> {
  const mark = kitMarkGentleDay().catch((error: unknown) => console.warn('[pet-checkin] gentle day not marked', error));
  await Promise.race([mark, new Promise((resolve) => setTimeout(resolve, GENTLE_WAIT_MS))]);
}

const log = (refId: string): Promise<CareResult> => logCare({ kind: 'checkin', source: 'pet-checkin', refId, label: 'Fluff-Up', share: 'me' });

/** Goals that are mine alone. Kept current by the module's root; a goal not known here is treated as a visible one. */
let quietGoals: ReadonlySet<string> = new Set();
export function rememberGoals(goals: readonly CareItem[]): void {
  quietGoals = quietGoalIds(goals);
}

/**
 * Always at 'me', whatever the dial says: a check-in reaches neither the activity feed nor my partner's phone.
 * Launched from a goal of mine alone, the goal's id is what ticks its row. The kit logs against any other goal at the
 * goal's own level, so there the check-in counts on its own and the goal stays unticked. A goal already done for
 * today does not stop the check-in from counting either.
 */
export async function logFluff(entryId: string, item?: string): Promise<CareResult> {
  if (!item || !quietGoals.has(item)) return log(entryId);
  try {
    const result = await log(item);
    if (result.entry.share === 'me') return result;
    // The goal was opened up on another device a moment ago: take that entry back and log a private one.
    await undoCare(result.entry.id);
    return await log(entryId);
  } catch (error) {
    if (error instanceof CoveError && error.code === 'done-for-today') return log(entryId);
    throw error;
  }
}

export const undoFluff = (careId: string): Promise<boolean> => undoCare(careId);

/**
 * Rainy-day parcels. The goods kit releases them through a hook, so the seam is a component that draws a row when
 * a parcel was let go today and nothing otherwise. Loaded on demand: the goods catalog is no small thing.
 */
export const ParcelRow = lazy(() => import('./ui/ParcelRow').catch(() => ({ default: () => null })));
