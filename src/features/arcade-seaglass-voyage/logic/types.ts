// Document shapes (spec section 5). Plain JSON only.
import type { Move } from '@/kits/arcade-seaglass-kit';
import type { Comfort } from './constants';

export type MemberId = string;

export interface ProgressDoc {
  level: number;
  member: MemberId;
  stars: 1 | 2 | 3;
  /** Best score on any clear. */
  best: number;
  /** Comfort of the run that set the current stars. */
  comfort: Comfort;
  /** That run used a returned wheel. */
  helped: boolean;
  firstAt: number;
  bestAt: number;
  rv: number;
}

export interface ClearRun { stars: 1 | 2 | 3; score: number; comfort: Comfort; helped: boolean; at: number; rv: number; }

/** Absent document === { furthest: 1, paired: 0, chapters: 0 }. */
export interface MapDoc { v: 1; furthest: number; paired: number; chapters: number; }
export interface Ledger { furthest: number; paired: number; chapters: number; }

export type RescueStatus = 'open' | 'returned' | 'done' | 'cancelled' | 'drifted';

export interface RescueDoc {
  kind: 'wheel' | 'pass';
  level: number;
  from: MemberId;
  status: RescueStatus;
  createdAt: number;
  expiresAt: number;
  note?: string;
  // wheel only
  rv?: number;
  before?: string;
  moves?: Move[];
  after?: string;
  won?: boolean;
  backNote?: string;
  returnedAt?: number;
  seen?: boolean;
  // pass only
  doneBy?: MemberId;
}

export type TideContext =
  | { kind: 'free' }
  | { kind: 'daily'; raftDay: string }
  | { kind: 'challenge'; challengeId: string };

/** Private; one per member per slot. */
export interface AttemptDoc {
  slot: 'voyage' | 'tide';
  level?: number;
  context?: TideContext;
  seed: number;
  rv: number;
  comfort: Comfort;
  /** serializeState */
  state: string;
  activeMs: number;
  wheelUsed: boolean;
  rescueId?: string;
  helped: boolean;
  bestMove: number;
  longestChain: number;
  /** Tide runs: id made when the run started, so a double submit counts once. */
  runId?: string;
}

/** Private; id `<memberId>.help`. */
export interface HelpDraftDoc { rid: string; moves: Move[]; }
