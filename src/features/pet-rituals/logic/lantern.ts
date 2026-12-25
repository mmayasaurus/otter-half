// Lantern Hour: how the light burns down, when the hour is offered, and when it closes itself. Pure.
import { LANTERN } from '../constants';

export type LocalDay = string;
export type Ticks = [boolean, boolean, boolean];
/** Tonight's record: device-local, never synced. */
export interface LanternNight {
  night: LocalDay;
  litAt: number;
  endedAt?: number;
  ticks: Ticks;
  line?: { itemId: string; text: string } | { none: true };
  loggedEntryId?: string;
}
export type LanternStage = 'lit' | 'low' | 'ember';
export interface LanternLook { dim: number; stage: LanternStage; minutesLeft: number; night: boolean }

const MIN = 60_000;
export const TOTAL_MS = LANTERN.totalMin * MIN;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function lanternPhase(elapsedMs: number, totalMs: number = TOTAL_MS): LanternLook {
  const dim = clamp(elapsedMs / totalMs, 0, 1);
  return {
    dim,
    stage: dim < LANTERN.lowFrom ? 'lit' : dim < 1 ? 'low' : 'ember',
    minutesLeft: Math.max(0, Math.ceil((totalMs - elapsedMs) / MIN)),
    night: elapsedMs >= LANTERN.nightAtMin * MIN,
  };
}

/** The fixed look of a stage, for a still scene (reduced motion, or dimming switched off). */
export const stillDim = (stage: LanternStage): number => (stage === 'lit' ? 0 : stage === 'low' ? LANTERN.lowFrom : 1);

export const roundUpTo5 = (minutes: number): number => Math.ceil(minutes / 5) * 5;

/** Whether my evening has started, on my own clock (minutes since local midnight). */
export function isLanternTime(lightAt: { h: number; m: number } | null, nowMinutes: number): boolean {
  if (!lightAt) return false;
  const end = LANTERN.nightEndHour * 60;
  const from = lightAt.h * 60 + lightAt.m;
  return from >= end ? nowMinutes >= from || nowMinutes < end : nowMinutes >= from && nowMinutes < end;
}

export const shouldLog = (o: { ticks: readonly boolean[]; elapsedMs: number }): boolean =>
  o.ticks.some(Boolean) || o.elapsedMs >= LANTERN.logAfterMin * MIN;

/** Minutes for the care entry: between 1 and the length of the hour. */
export const lanternMinutes = (elapsedMs: number): number => clamp(Math.round(elapsedMs / MIN), 1, LANTERN.totalMin);

/** Tonight's record, or null when there is none or it belongs to another night. */
export const tonight = (rec: LanternNight | null, night: LocalDay): LanternNight | null => (rec && rec.night === night ? rec : null);
export const isLit = (rec: LanternNight | null): boolean => rec !== null && rec.endedAt === undefined;

/**
 * A lantern nobody put out: null while it may keep burning, else what to credit. `speed` is lantern time per
 * clock time (1, except in the two-phone script).
 */
export function autoClose(rec: LanternNight | null, nowMs: number, night: LocalDay, speed = 1): { elapsedMs: number; log: boolean; tonight: boolean } | null {
  if (!rec || rec.endedAt !== undefined) return null;
  const burned = Math.max(0, nowMs - rec.litAt) * speed;
  const isTonight = rec.night === night;
  if (isTonight && burned < LANTERN.autoCloseMin * MIN) return null;
  const elapsedMs = Math.min(burned, TOTAL_MS);
  return { elapsedMs, log: rec.loggedEntryId === undefined && shouldLog({ ticks: rec.ticks, elapsedMs }), tonight: isTonight };
}

/** Untrusted device storage to a usable record. */
export function readNight(v: unknown): LanternNight | null {
  if (typeof v !== 'object' || v === null) return null;
  const n = v as Partial<LanternNight>;
  if (typeof n.night !== 'string' || typeof n.litAt !== 'number' || !Array.isArray(n.ticks) || n.ticks.length !== 3) return null;
  return n as LanternNight;
}
