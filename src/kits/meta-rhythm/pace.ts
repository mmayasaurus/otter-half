// How much the Raft suggests to me each day. Private, and worth nothing: no reward depends on it (spec 4.9).
import { RHYTHM } from './config';
import { writeMine } from './mine';
import { myRhythm } from './store';
import type { Pace, PaceCounts } from './types';

export const PACES: readonly Pace[] = ['light', 'regular', 'lots'];

export function paceCounts(p: Pace): PaceCounts {
  return { ...(RHYTHM.pace[p] ?? RHYTHM.pace.regular) };
}
export function currentPace(): Pace {
  const stored = myRhythm().pace;
  return stored && PACES.includes(stored) ? stored : 'regular';
}
export function setPace(pace: Pace): void {
  if (PACES.includes(pace)) void writeMine({ pace });
}
