// Document and state shapes (spec section 5). Everything here is plain JSON.
import type { ComfortLevel, RunContext } from '@/kits/arcade-kit';
import type { RecipeId } from './bundles';

export type Seat = 0 | 1;
export type Variant = 'endless' | 'deck20';
export type EmoteId = 'paw' | 'clear' | 'star' | 'heart';

export interface TraySlot {
  code: number;
  /** Only on the Shared Deck. */
  owner?: Seat;
  /** Filled by the fit promise. */
  swapped?: true;
}

export type Status = 'playing' | 'stuck' | 'complete' | 'over' | 'finished';

/** Everything the rules read or write. */
export interface CoreState {
  seed: number;
  recipe: RecipeId;
  /** Turning allowed. */
  rotation: boolean;
  /** 20 for Deck of 20, null otherwise. */
  limit: number | null;
  /** packCells(63 values 0..7, 3 bits). */
  board: string;
  /** Remaining bundle codes, index 0 next. */
  pile: number[];
  pileNo: number;
  dealt: number;
  /** Length 4. */
  tray: Array<TraySlot | null>;
  score: number;
  chain: number;
  bestChain: number;
  placed: number;
  planks: number;
  masts: number;
  lashes: number;
  swaps: number;
  status: Status;
}

/** arcade-raftwright.runs/<memberId>.<slot> — private to its author. */
export interface RunDoc {
  v: 1;
  rulesVersion: number;
  variant: Variant;
  context: RunContext;
  comfort: ComfortLevel;
  core: CoreState;
  undo: CoreState | null;
  /** Play time; each gap between placements counts at most 60 s. */
  activeMs: number;
  startedAt: number;
  /** Id handed to submitRun so a repeated submit counts once. */
  runId: string;
  /** submitRun has resolved; the results screen is restorable. */
  submitted?: true;
}

export interface LastMove {
  kind: 'place' | 'undo';
  moveNo: number;
  seat: Seat;
  code: number;
  col: number;
  row: number;
  rows: number[];
  cols: number[];
  points: number;
  lash: boolean;
  at: number;
}

/** arcade-raftwright.decks/shared — the one Shared Deck. */
export interface SharedDeckDoc {
  v: 1;
  rulesVersion: number;
  deckNo: number;
  comfort: ComfortLevel;
  /** Member ids; seat 0 started the deck. */
  seats: [string, string];
  turn: Seat | null;
  core: CoreState;
  placedBy: [number, number];
  lashesBy: [number, number];
  /** +1 on every placement and every undo. */
  moveNo: number;
  last: LastMove | null;
  undo: null | {
    by: Seat;
    core: CoreState;
    turn: Seat | null;
    placedBy: [number, number];
    lashesBy: [number, number];
  };
  startedAt: number;
  finishedAt?: number;
  /** Set at launch: this deck's score beat the joint best that stood before it. */
  record?: true;
  /** Keys of emotes that a bundle has covered: they never come back, even after the line clears. */
  swept?: string[];
  /** The launched deck this one replaced, so a partner who missed the launch still gets their share of it. */
  prev?: LaunchedDeck;
}

/** What remains known about a launched deck once the next one has taken its place. */
export interface LaunchedDeck {
  deckNo: number;
  score: number;
  /** Each partner had laid enough bundles for the launch to count for both. */
  counts: boolean;
  /** What its summary shows. Missing on decks that were replaced before this was kept. */
  facts?: LaunchFacts;
}

export interface LaunchFacts {
  seats: [string, string];
  placedBy: [number, number];
  lashes: number;
  bestChain: number;
  /** The deck as it was launched, packed. */
  board: string;
  record?: true;
}

export interface Mark {
  cell: number;
  e: EmoteId;
  at: number;
}

/** arcade-raftwright.marks/<memberId> */
export interface MarksDoc {
  deckNo: number;
  marks: Mark[];
}

/** arcade-raftwright.fleet/total — written only with db.inc. */
export interface FleetTotalDoc {
  sections?: number;
  by?: Record<string, number>;
}

/** arcade-raftwright.fleet/milestones */
export interface FleetMilestonesDoc {
  claimed: number[];
}

export function otherSeat(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}
