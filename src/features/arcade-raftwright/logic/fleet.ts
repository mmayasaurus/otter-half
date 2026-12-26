// Fleet arithmetic (spec 4.12): five sections make a raft; raft k has a name, a hull and a pennant of its own.
import { RAFT_NAMES } from '../content';
import type { CoreState } from './types';

export const SECTIONS_PER_RAFT = 5;
export const HULL_STYLES = 4;
export const MILESTONES: readonly number[] = [1, 5, 10, 25, 50];

export interface FleetView {
  sections: number;
  rafts: number;
  /** Sections on the raft under construction, 0..4. */
  onNext: number;
}

export function fleetView(sections: number | undefined): FleetView {
  // An undo that syncs before its placement can dip the counter below zero for a moment.
  const n = Math.max(0, Math.floor(sections ?? 0));
  return { sections: n, rafts: Math.floor(n / SECTIONS_PER_RAFT), onNext: n % SECTIONS_PER_RAFT };
}

const ROMAN: ReadonlyArray<readonly [number, string]> = [
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function roman(n: number): string {
  let left = Math.max(1, Math.floor(n));
  let out = '';
  for (const [value, digits] of ROMAN) {
    while (left >= value) {
      out += digits;
      left -= value;
    }
  }
  return out;
}

/** The name of raft `k` (0-based); later laps through the list are II, III and so on. */
export function raftName(k: number): string {
  const lap = Math.floor(k / RAFT_NAMES.length);
  const name = RAFT_NAMES[k % RAFT_NAMES.length]!;
  return lap === 0 ? name : `${name} ${roman(lap + 1)}`;
}

export function raftLook(k: number): { hull: number; pennant: number } {
  return { hull: k % HULL_STYLES, pennant: k % 6 };
}

/** Milestones the fleet has reached that nobody has celebrated yet. */
export function unclaimedMilestones(rafts: number, claimed: readonly number[]): number[] {
  return MILESTONES.filter((n) => rafts >= n && !claimed.includes(n));
}

/** Anything that may still take its latest placement back: a solo run or the Shared Deck. */
export interface Undoable {
  core: CoreState;
  undo: { core: CoreState } | CoreState | null;
}

/** Whether the latest placement launched a section that "Take it back" would still remove from the fleet. */
export function hasOpenLash({ core, undo }: Undoable): boolean {
  if (!undo || core.status === 'over' || core.status === 'finished') return false;
  return core.lashes > ('core' in undo ? undo.core : undo).lashes;
}
