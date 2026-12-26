// Reading and shaping this kit's documents. A JSON merge patch removes a key set to null, so every nullable field
// may be missing in the stored document; everything else in the kit sees the normalised shape.
import type { CoachId, DayKey, FloatDoc, MeDoc, TouchDayDoc, TuckReason } from '../types';
import { napActive } from './partnerView';

export const EMPTY_ME: MeDoc = {
  firstDay: null, lastOpenDay: null, coach: {}, dismissed: {}, dock: null, touchCursor: null, napShare: null, tuck: null,
  napUntil: null, welcomeDay: null,
};
const REASONS: readonly TuckReason[] = ['set-done', 'ceiling', 'chosen'];

export function normalizeMe(raw: Partial<MeDoc> | null | undefined): MeDoc {
  if (!raw || typeof raw !== 'object') return EMPTY_ME;
  const tuck = raw.tuck && typeof raw.tuck.day === 'string' && REASONS.includes(raw.tuck.reason) ? raw.tuck : null;
  return {
    firstDay: raw.firstDay ?? null,
    lastOpenDay: raw.lastOpenDay ?? null,
    coach: raw.coach ?? {},
    dismissed: raw.dismissed ?? {},
    dock: Array.isArray(raw.dock) ? raw.dock.filter((x) => typeof x === 'string') : null,
    touchCursor: raw.touchCursor ?? null,
    napShare: typeof raw.napShare === 'boolean' ? raw.napShare : null,
    tuck,
    napUntil: typeof raw.napUntil === 'number' ? raw.napUntil : null,
    welcomeDay: raw.welcomeDay ?? null,
  };
}

export function normalizeFloat(memberId: string, raw: Partial<FloatDoc> | null | undefined): FloatDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  return {
    memberId,
    nap: raw.nap?.on ? { on: true, until: raw.nap.until ?? null } : null,
    veil: raw.veil === true,
    updatedAt: raw.updatedAt ?? 0,
  };
}

export interface FloatInput {
  nowMs: number;
  quietUntil: number | null;
  /** The quiet tide's end as this phone last saw it (null: none seen since the app started). */
  lastQuietUntil: number | null;
  /** null: my presence level is not known on this phone yet. */
  presenceShared: boolean | null;
  napShare: boolean | null;
  /** When the nap I chose myself ends. */
  chosenNapUntil: number | null;
}

/** What my float doc should say now (spec 4.17). Returns null when nothing has to be written. */
export function nextFloat(prev: FloatDoc | null, i: FloatInput): Pick<FloatDoc, 'nap' | 'veil'> | null {
  const quiet = i.quietUntil !== null && i.quietUntil > i.nowMs ? i.quietUntil : null;
  // an open-ended nap only ever comes from the private presence level: until the level is known, it says what it was
  const shared = i.presenceShared ?? !(prev?.nap && prev.nap.until === null);
  const veil = quiet !== null || !shared;
  const chosen: FloatDoc['nap'] = i.chosenNapUntil !== null && i.chosenNapUntil > i.nowMs ? { on: true, until: i.chosenNapUntil } : null;
  let nap = prev?.nap ?? null;
  if (!shared) {
    nap = { on: true, until: null };
  } else {
    // the private presence level has just been left: back to the nap I chose, if it still runs
    if (nap && nap.until === null) nap = chosen;
    if (nap && !napActive(nap, i.nowMs)) nap = null;
    // the quiet tide that set this nap was ended early: the same
    if (nap && quiet === null && i.lastQuietUntil !== null && nap.until === i.lastQuietUntil) nap = chosen;
    if (i.napShare !== true) nap = null;
    else if (quiet !== null && (nap === null || (nap.until ?? 0) < quiet)) nap = { on: true, until: quiet };
  }
  const same = (prev?.veil ?? false) === veil && Boolean(prev?.nap) === Boolean(nap) && (prev?.nap?.until ?? null) === (nap?.until ?? null);
  return same ? null : { nap, veil };
}

/** Ids of my own touch-day docs that are old enough to delete. */
export function staleTouchDays(
  docs: readonly { id: string; data: Pick<TouchDayDoc, 'from' | 'day'> }[],
  me: string,
  today: DayKey,
  dayDiff: (a: DayKey, b: DayKey) => number,
  keepDays: number,
): string[] {
  return docs
    .filter((d) => d.data?.from === me && typeof d.data.day === 'string' && dayDiff(today, d.data.day) > keepDays)
    .map((d) => d.id);
}

/** The one coach line to show now, or null (spec 4.15). */
export function nextCoach(i: { firstDay: boolean; cleared: MeDoc['coach']; hasPartner: boolean; hasToday: boolean }): CoachId | null {
  if (!i.firstDay) return null;
  if (!i.cleared.otters) return 'otters';
  if (i.hasPartner && !i.cleared.touch) return 'touch';
  if (i.hasToday && !i.cleared.today) return 'today';
  return null;
}

/** Epoch ms of the next 04:00 on this device, when a chosen nap ends. */
export function nextRollover(nowMs: number): number {
  const d = new Date(nowMs);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4, 0, 0, 0);
  if (next.getTime() <= nowMs) next.setDate(next.getDate() + 1);
  return next.getTime();
}

export type SeaState = 'offline' | 'offlinePending' | 'sending' | 'slow' | 'caught' | null;
/**
 * The at-sea chip (spec 4.13). `lost`: the signal has been gone long enough to say so. `wasLost`: it was, and not
 * everything has been sent since. `slow`: with signal all along, something has waited for SLOW_SEND_MS.
 */
export function seaState(i: { online: boolean; pending: number; lost: boolean; wasLost: boolean; slow: boolean; justCaughtUp: boolean }): SeaState {
  if (!i.online) return !i.lost ? null : i.pending > 0 ? 'offlinePending' : 'offline';
  if (i.pending > 0) return i.wasLost ? 'sending' : i.slow ? 'slow' : null;
  return i.justCaughtUp ? 'caught' : null;
}
