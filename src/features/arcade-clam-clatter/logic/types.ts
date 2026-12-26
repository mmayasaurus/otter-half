// The shapes that are stored (spec 5.1). All of them are small, flat documents.
import type { ComfortLevel, RunContext } from '@/kits/arcade-kit';

export type Seat = 0 | 1;
export type Ramp = 'standard' | 'choppy';
export type Variant = 'launch15' | 'endless';

export interface CoreState {
  seed: number;
  ramp: Ramp;
  /** 63 cell kinds, 3 bits each. */
  kinds: string;
  /** 63 hit counts, 8 bits each. */
  hits: string;
  /** Last row generated. */
  rowNo: number;
  /** Rows held. */
  rows: number;
  launches: number;
  launchX: number;
  pearls: number;
  /** Fifteen Launches only; stays 0 elsewhere. */
  score: number;
  opened: number;
  bubbles: number;
  bestClatter: number;
  status: 'playing' | 'ashore' | 'complete';
}

/** The wall as it was before a launch: enough to play it again. */
export interface BeforeLaunch {
  kinds: string;
  hits: string;
  launchX: number;
  pearls: number;
}

export interface LastLaunch {
  moveNo: number;
  seat: Seat;
  cover?: true;
  aim: number;
  before: BeforeLaunch;
  hits: number;
  opened: number;
  bubbles: number;
  at: number;
}

/** arcade-clam-clatter.walls/shared */
export interface WallDoc {
  v: 1;
  rulesVersion: number;
  wallNo: number;
  /** Fixed at creation. */
  comfort: ComfortLevel;
  /** Member ids; seat 0 started the wall. */
  seats: [string, string];
  turn: Seat;
  turnSince: number;
  core: CoreState;
  by: { launches: [number, number]; opened: [number, number] };
  /** Who made core.bestClatter; the first to reach it keeps it. */
  clatterBy: Seat | null;
  /** +1 on every launch. */
  moveNo: number;
  last: LastLaunch | null;
  startedAt: number;
  finishedAt?: number;
}

/** arcade-clam-clatter.chalk/<memberId> */
export interface ChalkDoc { wallNo: number; moveNo: number; aim: number }

/** arcade-clam-clatter.log/w00007 */
export interface WallLogDoc { wallNo: number; rows: number; bestClatter: number; launches: number; endedAt: number }

/** arcade-clam-clatter.shelf/total. May exceed the number of finds; the screen clamps. */
export interface ShelfDoc { finds: number }

/** arcade-clam-clatter.runs/<memberId>.<slot>, private to its author. */
export interface RunDoc {
  v: 1;
  rulesVersion: number;
  variant: Variant;
  context: RunContext;
  comfort: ComfortLevel;
  runId: string;
  core: CoreState;
  activeMs: number;
  startedAt: number;
  submitted?: true;
}

export const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
