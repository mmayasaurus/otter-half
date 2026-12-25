// Shapes stored in shared documents (spec section 5). Pure types: no imports from hooks or UI.
import type { PartyLaunch } from '@/kits/party-play-kit';
import type { Topic } from '@/kits/party-deck-kit';
import type { Pace } from '../config';
import type { CategoryId, Difficulty } from '../content/types';

export type { CategoryId, Difficulty } from '../content/types';

export type MemberId = string;
export type Seat = 0 | 1;
export type OptionIndex = 0 | 1 | 2 | 3;
export type SeatOrDraw = Seat | 'draw';
export type DecidedBy = 'points' | 'tiebreak' | 'level';

/** A dealt question, frozen: options already shuffled, identical on both phones. */
export interface StepItem {
  id: string;
  cat: CategoryId;
  d: Difficulty;
  q: string;
  opts: [string, string, string, string];
  a: OptionIndex;
  explain: string;
  topics?: Topic[];
  num?: { value: number; unit?: string };
}

/** A sealed answer in a Daily Six or a Duel leg. Never null. */
export interface TriviaAnswer { id: string; pick?: OptionIndex; n?: number; pass?: true }

export interface Row { id: string; x: number | null; y: number | null; pts?: [number, number]; void?: true }

export interface DailySummary {
  v: 1; kind: 'daily'; seats: [MemberId, MemberId];
  known: number; both: number; onlyX: number; onlyY: number; neither: number; twins: number;
  each: [number, number]; rows: Row[];
}
export interface TieBreak { value: number; unit?: string; x: number | null; y: number | null }
export interface DuelSummary {
  v: 1; kind: 'duel'; live: boolean; seats: [MemberId, MemberId];
  scores: [number, number]; winner: SeatOrDraw; decidedBy: DecidedBy;
  tb?: TieBreak; rows: Row[];
}

export interface DailyConfig { v: 1; day: string; bank: number }
export interface DuelConfig { v: 1; bank: number }

// ---- live rooms --------------------------------------------------------------------------------------------

export interface LiveAnswer { pick?: OptionIndex | null; n?: number | null; ms: number; late?: true; pass?: true }

export interface DuelLogRow {
  roundNo: number; item: StepItem; picks: [number | null, number | null]; ms: [number, number]; pts: [number, number];
}
export interface DuelRoom {
  v: 1; kind: 'duel';
  phase: 'lobby' | 'pick' | 'question' | 'done' | 'closed';
  seats: [MemberId, MemberId]; createdBy: MemberId; createdAt: number; touchedAt: number;
  pace: Pace; seed: string;
  startAt?: number;
  /** 1..7; 8 = tide-breaker; 0 in the lobby. */
  roundNo: number;
  picker?: Seat; offer?: CategoryId[]; pickBy?: number;
  cat?: CategoryId; item?: StepItem; openAt?: number;
  /** Wash-outs of the current round. */
  voids: number;
  chosen: Partial<Record<CategoryId, number>>;
  scores: [number, number];
  log: DuelLogRow[];
  tb?: { item: StepItem; n: [number | null, number | null]; ms: [number, number] };
  winner?: SeatOrDraw; decidedBy?: DecidedBy;
}

export interface ClimbRoom {
  v: 1; kind: 'climb'; phase: 'setup' | 'play'; seats: [MemberId, MemberId]; touchedAt: number;
  climb?: ClimbState; launch: PartyLaunch;
}
export type RoomState = DuelRoom | ClimbRoom;

// ---- the climb ---------------------------------------------------------------------------------------------

export interface ClimbCfg {
  steps: number; ropes: number; ledges: number[]; stars: [number, number, number];
  /** One tier per step. */
  tiers: Difficulty[];
}
export type ClimbEvent = 'up' | 'ledge' | 'star' | 'rope' | 'fall' | 'summit' | 'out' | 'void';
export interface ClimbTools { half: boolean; swap: boolean }
export interface ClimbLast { item: StepItem; by: Seat; pick: number | null; ok: boolean; void?: true; event: ClimbEvent }
export interface ClimbLogRow { id: string; d: Difficulty; by: Seat; ok: boolean; tool?: 'half' | 'swap'; void?: true }
export interface ClimbState {
  v: 1; cfg: ClimbCfg;
  phase: 'question' | 'asked' | 'over';
  /** The step being attempted, 1..steps. */
  step: number;
  /** Highest step cleared so far, 0..steps. */
  best: number;
  ropes: number;
  /** Highest ledge reached, 0 = none. */
  ledge: number;
  safetyUsed: boolean;
  /** Questions opened so far, counting the current one. */
  t: number;
  answerer: Seat;
  asked: boolean;
  /** By seat; true = still held. */
  tools: [ClimbTools, ClimbTools];
  q: StepItem;
  hidden: number[];
  note?: { from: Seat; text: string };
  last?: ClimbLast;
  log: ClimbLogRow[];
  end?: 'summit' | 'ropes' | 'called';
}
export type ClimbMove =
  | { t: 'answer'; pick: number; next?: StepItem }
  | { t: 'ask' }
  | { t: 'half'; note?: string }
  | { t: 'swap'; note?: string }
  | { t: 'back'; note?: string }
  | { t: 'pass'; next?: StepItem }
  | { t: 'stop' };

// ---- module documents --------------------------------------------------------------------------------------

export interface ViewDoc { finishedAt?: number; later?: true }
export interface HistoryDoc {
  at: number; seats: [MemberId, MemberId]; path: string;
  mode: 'daily' | 'duel' | 'climb'; live?: true; short?: true;
  daily?: { day: string; known: number; each: [number, number] };
  duel?: { scores: [number, number]; winner: SeatOrDraw; decidedBy: DecidedBy };
  climb?: { best: number; steps: number; stars: 0 | 1 | 2 | 3; end: 'summit' | 'ropes' | 'called'; prevBest: number };
}
export interface Tallies {
  dailies: number; dailyKnown: number;
  duels: number; duelLevel: number; duelWins: Record<MemberId, number>;
  climbs: number; climbBest: number; climbStars: number; summits: number;
}
export interface Counted { at: number; by: MemberId }
export interface SoloStats { runs: number; wins: number; level: number; answered: number; correct: number }
