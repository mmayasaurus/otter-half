// What this feature stores, and what it reads content as. Types and small constants only.
import type { Bundle, FlagCond, Id, MemberId, NodeKind, OddJobDef } from '@/kits/rpg-engine';
import type { Counter } from '@/kits/rpg-save';

export type DayKey = string;
export const BOARD = 'rpg-quests.board';
export const PAIR = 'rpg-quests.pair';
export const PAIR_ID = 'now';
export const DOC_V = 1;

export interface JobSlot { seq: number; jobId: Id; day: DayKey; since: number; base?: number }
export interface BoardDoc {
  v: 1; memberId: MemberId;
  /** The day it was last topped up. */
  day: DayKey;
  /** The next slot number. It is part of the payout key, so it never goes back. */
  seq: number;
  /** Unfiled, seq ascending. */
  jobs: JobSlot[];
  /** The last drawn ids, oldest first. */
  recent: Id[];
  filed: number;
  swapDay?: DayKey;
  /** Swapped away while `seq` was this: not drawn again for a while. */
  swaps?: { id: Id; seq: number }[];
  pairSeen: number;
  hint: number;
  doodle?: { id: Id; at: number } | null;
}
export interface PairDoc {
  v: 1; n: number; jobId: Id; since: number; base?: number; recent: Id[];
  filed?: { day: DayKey; at: number; by: MemberId } | null;
}

export type JobGoal = OddJobDef['goal'] | { k: 'cook' } | { k: 'counter'; counter: Counter } | { k: 'unknown' };
export interface Job {
  id: Id; title: string; text: string; pair: boolean; weight: number; minChapter: number; n: number; goal: JobGoal; gone: boolean;
}

export type Who = 'either' | 'each' | 'other';
export type StepGoal =
  | { k: 'run'; kind: NodeKind; defId: Id; who: Who }
  | { k: 'settle'; looseEndId: Id; n: number }
  | { k: 'bring'; materialId: Id; n: number }
  | { k: 'flag'; cond: FlagCond }
  | { k: 'done' };
export interface Step { id: Id; text: string; goal: StepGoal; onDone?: Bundle }
export interface Errand {
  id: Id; chapterId: Id; chapterIndex: number; regionId: Id; order: number; title: string; giver?: Id; blurb: string;
  requires: FlagCond[]; give: Bundle; steps: Step[]; closing?: string; rewardFlag?: string;
}
export interface Visit {
  sceneId: Id; chapterId: Id; regionId: Id; title: string; weight: number; once: boolean; requires: FlagCond[];
}
/** A scene that can always be opened from the foot of the Slate. */
export interface OpenScene { kind: 'later' | 'late-paw'; sceneId: Id; chapterId: Id; title: string }

/** `flags` of the chapter that owns the definition, or of any other by id. */
export type FlagsOf = (chapterId: Id) => Record<string, number>;
export const START = 'start';
