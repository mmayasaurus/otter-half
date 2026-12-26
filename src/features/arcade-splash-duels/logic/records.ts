// Per-splash bests, and what a partner may see of one that was set in a run they have not played yet.
import type { ComfortLevel } from '@/kits/arcade-kit';

export interface SplashBest { points: number; raw: number; comfort: ComfortLevel; at: number }
export interface SplashRecordDoc extends SplashBest {
  /** Set in a sealed run: until then the partner's phone shows `prev`, the best from before it. */
  sealed?: { until: number; prev?: SplashBest };
}

/** Daily results open by the end of the Raft day at the latest, wherever the two of you are. */
export const DAILY_SEAL_MS = 36 * 3_600_000;
/** A free gauntlet may still be sent as a sealed challenge from its results. */
export const FREE_SEAL_MS = 10 * 60_000;

const bare = ({ points, raw, comfort, at }: SplashBest): SplashBest => ({ points, raw, comfort, at });

/** What the partner sees now. */
export function openBest(doc: SplashRecordDoc | undefined, nowMs: number): SplashBest | undefined {
  if (!doc) return undefined;
  return doc.sealed && nowMs < doc.sealed.until ? doc.sealed.prev : bare(doc);
}

/** The document after a play, or undefined when it is no improvement. */
export function improve(doc: SplashRecordDoc | undefined, next: SplashBest, sealUntil: number | undefined, nowMs: number): SplashRecordDoc | undefined {
  if (next.points <= (doc?.points ?? 0)) return undefined;
  if (sealUntil === undefined) return next;
  const prev = openBest(doc, nowMs);
  return { ...next, sealed: { until: Math.max(sealUntil, doc?.sealed && nowMs < doc.sealed.until ? doc.sealed.until : 0), ...(prev ? { prev } : {}) } };
}

/** The same best with its seal moved, or lifted (`until` undefined). */
export function reseal(doc: SplashRecordDoc, until: number | undefined): SplashRecordDoc {
  return until === undefined || !doc.sealed ? bare(doc) : { ...doc, sealed: { ...doc.sealed, until } };
}
