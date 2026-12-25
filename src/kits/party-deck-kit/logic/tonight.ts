// Effective Tonight: the stored value, or null once it is unset or older than eight hours.
import { TONIGHT_TTL_MS } from '../constants';
import type { Mood, Tonight } from '../types';

export interface TonightDoc { setting?: 'together' | 'apart'; mood?: Mood | null; setAt?: number }

/** What useTonight() shows when nothing is set. */
export const UNSET_TONIGHT: Tonight = Object.freeze({ setting: 'apart', setAt: 0 }) as Tonight;

export function isTonightSet(doc: TonightDoc | null | undefined, nowMs: number): boolean {
  if (!doc || typeof doc.setAt !== 'number' || doc.setAt <= 0) return false;
  return nowMs - doc.setAt < TONIGHT_TTL_MS;
}

/** null when unset or expired. Expiry writes nothing; an old value is simply ignored. */
export function effectiveTonight(doc: TonightDoc | null | undefined, nowMs: number): Tonight | null {
  if (!doc || !isTonightSet(doc, nowMs)) return null;
  const t: Tonight = { setting: doc.setting === 'together' ? 'together' : 'apart', setAt: doc.setAt as number };
  if (doc.mood) t.mood = doc.mood;
  return t;
}

/** The merge patch for useTonight().set(patch). */
export function tonightPatch(prev: TonightDoc | null | undefined, patch: { setting?: 'together' | 'apart'; mood?: Mood },
  nowMs: number, wasSet: boolean): Record<string, string | number | null> {
  const out: Record<string, string | number | null> = { setAt: nowMs };
  if (patch.setting) out.setting = patch.setting;
  else if (!wasSet || !prev?.setting) out.setting = wasSet && prev?.setting ? prev.setting : 'apart';
  if ('mood' in patch) out.mood = patch.mood ?? null;
  else if (!wasSet) out.mood = null;
  return out;
}
