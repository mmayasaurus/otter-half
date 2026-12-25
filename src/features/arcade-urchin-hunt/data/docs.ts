// Collections and document shapes of Urchin Hunt (spec section 5). Nothing here runs.
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { PoolSize } from '../logic/spec';

export const GAME = 'arcade-urchin-hunt';
export const POOLS = 'arcade-urchin-hunt.pools';
export const RECORDS = 'arcade-urchin-hunt.records';
export const PINGS = 'arcade-urchin-hunt.pings';
export const NOTES = 'arcade-urchin-hunt.notes';
export const SOLO = 'arcade-urchin-hunt.solo';
export const SEEN = 'arcade-urchin-hunt.seen';
export const logOf = (poolId: string): string => `arcade-urchin-hunt.log.${poolId}`;

export interface PoolDone {
  outcome: 'cleared' | 'washed' | 'drained';
  at: number;
  tideMs: number;
  ouches: number;
  /** Cells opened per member. */
  opened: Record<string, number>;
  /** Each member opened at least one cell. */
  both: boolean;
  /** The final board, one bit per cell. */
  open: string;
  ouchCells: number[];
  jointBest?: boolean;
}

export interface PoolDoc {
  v: 1;
  rulesVersion: number;
  size: PoolSize;
  seed: number;
  first: number;
  gen: number;
  startedAt: number;
  done?: PoolDone;
}

export interface RecordDoc {
  ms?: number;
  ouches?: number;
  comfort?: ComfortLevel;
  /** chain: most urchins found in one hunt turn. */
  n?: number;
  at: number;
}

export interface PingDoc {
  cell: number;
}
export interface NotesDoc {
  marks: string;
}
export interface SeenDoc {
  last: string;
}

export const soloRecordId = (memberId: string, size: PoolSize): string => `${memberId}.solo-${size}`;
export const chainRecordId = (memberId: string): string => `${memberId}.chain`;
