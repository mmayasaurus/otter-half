// Document shapes and ids (5.1). Every collection is `meta-seasons.*` and only this kit writes them.
import type { DayKey, Hemisphere, MemberId, RewardKey, SeasonNames, YourDay } from './types';

export const COLL = {
  settings: 'meta-seasons.settings',
  state: 'meta-seasons.state',
  claims: 'meta-seasons.claims',
  washed: 'meta-seasons.washed',
  yourdays: 'meta-seasons.yourdays',
  raftday: 'meta-seasons.raftday',
  marks: 'meta-seasons.marks',
  prep: 'meta-seasons.prep',
  mine: 'meta-seasons.mine',
} as const;

export const stepsColl = (pathId: string): string => `meta-seasons.steps.${pathId}`;
export const RAFT_DOC = 'raft';

/** settings / 'raft' — shared, merge writes. */
export interface SettingsDoc {
  hemisphere?: Hemisphere;
  names?: SeasonNames;
  confirmedAt?: number;
  confirmedBy?: MemberId;
  /** Each phone merges only its own key. */
  guess?: Record<MemberId, Hemisphere>;
  /** Written once, with compare-and-set on the document revision. */
  pairedDay?: DayKey;
  /** Enabled holiday pack ids; always absent in v1. */
  packs?: string[];
}
/** state / 'raft' — shared, merge writes. */
export interface PathStateDoc { activePathId?: string | null; pickedBy?: MemberId; pickedAt?: number }

export type StepSlot = 's1' | 's2' | 'hold';
/** steps.<pathId> / '<dayKey>.<slot>' — shared, plain set, never updated or deleted. */
export interface StepDoc { day: DayKey; slot: StepSlot; at: number }

/** claims / 'path.<pathId>.<n>' | 'tide.<tideId>' | 'tide.<tideId>.<year>' — created with { ifRev: 0 }. */
export interface ClaimDoc {
  kind: 'path' | 'tide' | 'tide-return';
  pathId?: string;
  n?: number;
  tideId?: string;
  year?: number;
  /** The economy key to settle with; absent for item-only claims. */
  key?: RewardKey;
  /** Present when the reward is an item. */
  itemRef?: string;
  by: MemberId;
  at: number;
  /** Merged to true once the grant was taken (its receipt was not `pending`), or at once when there is no key. */
  settled: boolean;
}
/** washed / '<tideId>.<year>' — shared, merge, idempotent. */
export interface WashedDoc { tideId: string; year: number; day: DayKey }
/** yourdays / newId() — shared. */
export type YourDayDoc = Omit<YourDay, 'id'>;
/** raftday / '<n>.<memberId>' — SEALED with seal key 'rd-<n>'. */
export interface RaftDayAnswerDoc { n: number; text: string; at: number }
/** marks / '<markId>' — shared, plain set; once-only bookkeeping. */
export interface MarkDoc { at: number; by: MemberId }
/** prep / '<memberId>.<yourDayId>.<year>' — PRIVATE to its author. */
export interface PrepDoc { note?: string; dismissed?: boolean; at: number }
/** mine / '<memberId>' — PRIVATE to its author. */
export interface MineDoc { claimsSeenAt?: number; showMoon?: boolean; seasonSheetSeen?: boolean; seasonSeen?: string }

export const pathClaimId = (pathId: string, n: number): string => `path.${pathId}.${n}`;
/** A tide id already starts with 'tide.', so the claim id is the tide id itself (first gift) or adds the year. */
export const tideClaimId = (tideId: string, year?: number): string => (year === undefined ? tideId : `${tideId}.${year}`);
export const washedId = (tideId: string, year: number): string => `${tideId}.${year}`;
export const raftAnswerId = (n: number, memberId: MemberId): string => `${n}.${memberId}`;
export const raftSealKey = (n: number): string => `rd-${n}`;
export const prepId = (memberId: MemberId, yourDayId: string, year: number): string => `${memberId}.${yourDayId}.${year}`;
/** The notice about a Raft Day that has not been answered by both, and the one that says it has. */
export const RAFT_TAG = {
  waiting: (n: number) => `raftday.${n}`,
  reveal: (n: number) => `raftday.${n}.reveal`,
} as const;
export const MARK = {
  season: (key: string) => `season.${key}`,
  tide: (tideId: string, year: number) => `${tideId}.${year}`,
  raftDay: (n: number) => `raftday.${n}`,
  raftRevealed: (n: number) => `raftday.revealed.${n}`,
  /** One per member: this phone has cleared the notices of a revealed Raft Day. */
  raftSettled: (n: number, memberId: MemberId) => `raftday.settled.${n}.${memberId}`,
  catalog: (tideId: string) => `catalog.${tideId}`,
  yours: (id: string, year: number) => `yours.${id}.${year}`,
  gift: (pathId: string, n: number) => `path.gift.${pathId}.${n}`,
  headline: (pathId: string) => `path.headline.${pathId}`,
  finished: (pathId: string) => `path.finished.${pathId}`,
} as const;
