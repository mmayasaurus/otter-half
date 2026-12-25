// Checkpoints: a running session leaves a small note on the device so a killed page never loses what was
// done. `takeLeftover` turns the note into a summary exactly once.
import { getPref, setPref } from '@/core/prefs';
import { now } from '@/core/sdk';
import { PREF_KEYS } from '../prefs';
import type { SessionCheckpoint, SessionRecord, SessionSummary } from '../types';
import { summarise } from './math';

export const LEFTOVER_MAX_AGE_MS = 48 * 60 * 60 * 1000;

function isRecordShape(r: unknown): r is SessionRecord {
  if (typeof r !== 'object' || r === null) return false;
  const rec = r as Record<string, unknown>;
  return (
    typeof rec.startedAt === 'number' &&
    typeof rec.plannedMs === 'number' &&
    typeof rec.pausedMs === 'number' &&
    (rec.pausedAt === null || typeof rec.pausedAt === 'number') &&
    (rec.stoppedAt === null || typeof rec.stoppedAt === 'number')
  );
}

function isCheckpoint(cp: unknown): cp is SessionCheckpoint {
  if (typeof cp !== 'object' || cp === null) return false;
  const c = cp as Record<string, unknown>;
  return isRecordShape(c.rec) && typeof c.countAfterSec === 'number' && typeof c.lastAliveAt === 'number';
}

export function saveCheckpoint(resumeKey: string, rec: SessionRecord, countAfterSec: number, nowMs: number): void {
  const cp: SessionCheckpoint = { rec, countAfterSec, lastAliveAt: nowMs };
  setPref(PREF_KEYS.checkpoint(resumeKey), cp);
}

export function readCheckpoint(resumeKey: string): SessionCheckpoint | null {
  const raw = getPref<unknown>(PREF_KEYS.checkpoint(resumeKey), null);
  return isCheckpoint(raw) ? raw : null;
}

/** `@/core/prefs` has no remove, so a cleared checkpoint is stored as `null`. */
export function clearCheckpoint(resumeKey: string): void {
  if (getPref<unknown>(PREF_KEYS.checkpoint(resumeKey), null) !== null) setPref(PREF_KEYS.checkpoint(resumeKey), null);
}

/**
 * Pure: the summary a checkpoint is worth at `nowMs`, or `null` when it is older than 48 hours or holds less
 * than one second. The session is taken to have ended when the page was last known alive (or when it was
 * paused), never later.
 */
export function leftoverSummary(cp: SessionCheckpoint, nowMs: number): SessionSummary | null {
  if (nowMs - cp.lastAliveAt > LEFTOVER_MAX_AGE_MS) return null;
  const asOf = cp.rec.stoppedAt ?? cp.rec.pausedAt ?? cp.lastAliveAt;
  const summary = summarise(cp.rec, asOf, cp.countAfterSec, 'recovered');
  if (summary.elapsedSec < 1) return null;
  return { ...summary, endedAt: asOf };
}

/**
 * Reads and deletes the checkpoint left by a session that never got to finish (the page was killed or
 * reloaded). Call it once when your screen opens and log the result like any other summary.
 */
export function takeLeftover(resumeKey: string): SessionSummary | null {
  const cp = readCheckpoint(resumeKey);
  if (!cp) return null;
  clearCheckpoint(resumeKey);
  return leftoverSummary(cp, now());
}
