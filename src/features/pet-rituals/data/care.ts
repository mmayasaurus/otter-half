// How the rituals report to the Cove. Logging never gets in the way: a session that cannot be logged ends quietly.
import { now } from '@/core/sdk';
import { CoveError, logCare, nightKey, setWhereabouts } from '@/kits/pet-cove-kit';
import type { CareResult, LogCareInput } from '@/kits/pet-cove-kit';
import { MODULE } from '../constants';
import { LANTERN_COPY } from '../content/lantern';
import { TOTAL_MS, autoClose, lanternMinutes, shouldLog } from '../logic/lantern';
import type { LanternNight } from '../logic/lantern';
import { asleepUntil } from '../logic/night';
import { nightRecord, saveNight } from './prefs';
import { warn } from './warn';

export type RitualCare = Omit<LogCareInput, 'source'>;

/** Log one ritual. `otherwise` is used once when the care item behind `refId` is already ticked today. */
export async function logRitual(input: RitualCare, otherwise?: Pick<LogCareInput, 'refId' | 'share'>): Promise<CareResult | null> {
  try {
    return await logCare({ ...input, source: MODULE });
  } catch (error) {
    if (otherwise && error instanceof CoveError && error.code === 'done-for-today') return logRitual({ ...input, ...otherwise });
    warn('logging a ritual', error);
    return null;
  }
}

/**
 * Care that belongs to going to sleep. Logging care wakes the otter, so when tonight's paw is already held it is
 * tucked in again. `held` is asked before and after: right after a cold start the night may still be loading.
 */
export async function logBedtimeCare(input: RitualCare, held: () => boolean, otherwise?: Pick<LogCareInput, 'refId' | 'share'>): Promise<CareResult | null> {
  const before = held();
  const result = await logRitual(input, otherwise);
  if (result && (before || held())) {
    try {
      await setWhereabouts({ state: 'asleep', until: asleepUntil(now()) });
    } catch (error) {
      warn('tucking the otter back in', error);
    }
  }
  return result;
}

function hour(minutesOf: number, item?: string): [RitualCare, Pick<LogCareInput, 'refId' | 'share'>] {
  const own = { refId: 'lantern-hour', share: 'me' } as const;
  return [{ kind: 'winddown', label: LANTERN_COPY.title, minutes: lanternMinutes(minutesOf), ...own, ...(item ? { refId: item } : {}) }, own];
}
/** The record may have moved on while the entry was being written. */
function noteEntry(rec: LanternNight, result: CareResult | null): void {
  const latest = nightRecord();
  if (result && latest?.night === rec.night) saveNight({ ...latest, loggedEntryId: result.entry.id });
}

/** "Lanterns out". Closes the evening at once; resolves with the entry, or null when there was nothing to log. */
export async function closeLantern(o: { speed: number; item?: string; held(): boolean }): Promise<CareResult | null> {
  const rec = nightRecord();
  if (!rec || rec.endedAt !== undefined) return null;
  const at = now();
  saveNight({ ...rec, endedAt: at });
  const elapsedMs = (at - rec.litAt) * o.speed;
  if (rec.loggedEntryId !== undefined || !shouldLog({ ticks: rec.ticks, elapsedMs })) return null;
  const [input, own] = hour(elapsedMs, o.item);
  const result = await logBedtimeCare(input, o.held, own);
  noteEntry(rec, result);
  return result;
}

/** A lantern nobody put out: closed without a word, with at most the half hour credited. */
export async function closeForgottenLantern(o: { speed: number; held(): boolean }): Promise<void> {
  const rec = nightRecord();
  const at = now();
  const plan = autoClose(rec, at, nightKey(at), o.speed);
  if (!rec || !plan) return;
  saveNight({ ...rec, endedAt: Math.min(at, rec.litAt + TOTAL_MS / o.speed) });
  if (!plan.log) return;
  const [input] = hour(plan.elapsedMs);
  noteEntry(rec, plan.tonight ? await logBedtimeCare(input, o.held) : await logRitual(input));
}
