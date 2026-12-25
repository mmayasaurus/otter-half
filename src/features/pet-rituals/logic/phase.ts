// In-step maths for two thumbs breathing together. Pure. The live duet that uses it is a later stage; the units
// are built and tested now so the numbers are settled.
import { PHASE } from '../constants';

export interface ThumbEvent { k: 'in' | 'out'; at: number }

/** How far apart two thumbs turned the same way, or null when they cannot be compared. */
export function phaseDelta(mine: ThumbEvent | null, theirs: ThumbEvent | null, nowMs: number): number | null {
  if (!mine || !theirs || mine.k !== theirs.k) return null;
  if (nowMs - mine.at > PHASE.staleMs || nowMs - theirs.at > PHASE.staleMs) return null;
  return Math.abs(mine.at - theirs.at);
}

export function inPhase(mine: ThumbEvent | null, theirs: ThumbEvent | null, nowMs: number): boolean {
  const delta = phaseDelta(mine, theirs, nowMs);
  return delta !== null && delta <= PHASE.tolMs;
}

/** 0..1 */
export const syncStrength = (delta: number | null): number =>
  delta === null ? 0 : Math.min(1, Math.max(0, 1 - delta / PHASE.tolMs));

/** Evaluated once per matched pair of turns. */
export const stepStreak = (prev: number, delta: number | null): number =>
  delta !== null && delta <= PHASE.tolMs ? prev + 1 : 0;
