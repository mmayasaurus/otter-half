// Session maths. Everything is derived from timestamps, never from counted ticks, so a phone that slept,
// was backgrounded or stalled reports the right time the moment it looks again. No function reads a clock.
import type { SessionRecord, SessionSummary } from '../types';

export const DEFAULT_COUNT_AFTER_SEC = 30;

export function startRecord(nowMs: number, plannedSec: number): SessionRecord {
  return {
    startedAt: nowMs,
    plannedMs: Math.max(0, Math.round(plannedSec * 1000)),
    pausedAt: null,
    pausedMs: 0,
    stoppedAt: null,
  };
}

export function pauseRecord(r: SessionRecord, nowMs: number): SessionRecord {
  if (r.pausedAt !== null || r.stoppedAt !== null) return r;
  return { ...r, pausedAt: nowMs };
}

export function resumeRecord(r: SessionRecord, nowMs: number): SessionRecord {
  if (r.pausedAt === null || r.stoppedAt !== null) return r;
  return { ...r, pausedMs: r.pausedMs + Math.max(0, nowMs - r.pausedAt), pausedAt: null };
}

/** A paused session stops at the moment it was paused. */
export function stopRecord(r: SessionRecord, nowMs: number): SessionRecord {
  if (r.stoppedAt !== null) return r;
  return { ...r, stoppedAt: r.pausedAt ?? nowMs };
}

export function recordElapsedMs(r: SessionRecord, nowMs: number): number {
  const end = r.stoppedAt ?? r.pausedAt ?? nowMs;
  const raw = end - r.startedAt - r.pausedMs;
  const cap = r.plannedMs > 0 ? r.plannedMs : Infinity;
  return Math.min(cap, Math.max(0, raw));
}

/** Whole minutes for `logCare`: 0 when the session does not count, otherwise at least 1. */
export function careMinutes(elapsedSec: number, counted: boolean): number {
  return counted ? Math.max(1, Math.round(elapsedSec / 60)) : 0;
}

export function summarise(
  r: SessionRecord,
  nowMs: number,
  countAfterSec: number,
  endedBy: SessionSummary['endedBy'],
): SessionSummary {
  const elapsedMs = recordElapsedMs(r, nowMs);
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const plannedSec = r.plannedMs / 1000;
  const threshold = r.plannedMs > 0 ? Math.min(countAfterSec, plannedSec) : countAfterSec;
  const counted = elapsedSec >= threshold;
  const completed = r.plannedMs > 0 ? elapsedMs >= r.plannedMs : counted;
  return {
    elapsedSec,
    plannedSec,
    completed,
    counted,
    minutes: careMinutes(elapsedSec, counted),
    endedBy,
    startedAt: r.startedAt,
    endedAt: r.stoppedAt ?? nowMs,
  };
}

/**
 * Turns any kit summary into the input for the Cove engine's `logCare`, or `null` when the session does not
 * count (then nothing is logged and nothing is said about it). Typed structurally so the kit needs no
 * dependency on `pet-cove-kit`.
 */
export function toCare<K extends string>(
  s: { counted: boolean; minutes: number },
  base: { kind: K; source: string; refId?: string; together?: boolean },
): { kind: K; source: string; refId?: string; together?: boolean; minutes: number } | null {
  if (!s.counted) return null;
  return { ...base, minutes: s.minutes };
}
