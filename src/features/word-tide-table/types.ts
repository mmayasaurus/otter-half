// Shapes of everything Tide Table stores or passes around. No runtime code.
import type { MemberId, Word } from '@/kits/word-kit';

export type Bite = 'code' | 'tangle' | 'stones';
export type Drops = 0 | 1 | 2 | 3;
export type TideId = 'low' | 'slack' | 'turning' | 'flood' | 'spring' | 'king';
export type CodeLength = 4 | 5 | 6;
export type Nudge = 'first' | 'lock';

/** Payload of word-tide-table.daily/<dayKey>. Answers are veiled, never plain. */
export interface TidePayload {
  v: 1;
  code: { len: CodeLength; veiled: string };
  tangle: { letters: string; veiled: string; lockIndex: number };
  stones: { start: Word; target: Word; par: number; veiledPath: string };
}

/** The same table with its answers readable. Lives in memory only. */
export interface OpenTable {
  code: { len: CodeLength; answer: Word };
  tangle: { letters: string; answer: Word; lockIndex: number };
  stones: { start: Word; target: Word; par: number; commonPath: Word[] };
}

export interface CodeProgress {
  guesses: Word[];
  startedAt: number;
  endedAt?: number;
  solved?: boolean;
}
export interface TangleProgress {
  startedAt: number;
  calm: boolean;
  nudges: Nudge[];
  tries: number;
  endedAt?: number;
  ms?: number;
  solved?: boolean;
  found?: Word;
}
export interface StonesProgress {
  startedAt: number;
  path: Word[];
  laid: Word[];
  lifts: number;
  otter: boolean;
  /** The word the otter laid, so its stone can wear the paw print. */
  otterWord?: Word;
  endedAt?: number;
  solved?: boolean;
}
export interface BiteProgress {
  code?: CodeProgress;
  tangle?: TangleProgress;
  stones?: StonesProgress;
}

/** word-tide-table.progress/<dayKey>.<memberId>, private to its author. */
export interface DayProgress extends BiteProgress {
  dayKey: string;
  /** My sealed result is in. */
  submittedAt?: number;
  /** This phone closed the day after it was over. */
  closedAt?: number;
  teaseSkipped?: boolean;
  revealSeenAt?: number;
  sent?: { finished?: true; bestTangle?: true; bestDay?: true };
}

export interface CodeResult {
  guesses: Word[];
  solved: boolean;
  drops: Drops;
}
export interface TangleResult {
  ms: number;
  calm: boolean;
  nudges: number;
  tries: number;
  solved: boolean;
  found?: Word;
  drops: Drops;
}
export interface StonesResult {
  path: Word[];
  laid: number;
  lifts: number;
  otter: boolean;
  otterWord?: Word;
  solved: boolean;
  drops: Drops;
}

/** One partner's sealed day. */
export interface DayResult {
  v: 1;
  dayKey: string;
  member: MemberId;
  /** All three bites ended before this phone closed the day. */
  complete: boolean;
  finishedAt: number;
  code: CodeResult | null;
  tangle: TangleResult | null;
  stones: StonesResult | null;
  total: number;
}

export interface DayMember {
  drops: (Drops | null)[];
  total: number;
  complete: boolean;
  /** The whole result, only when it came after the sealed round had closed. */
  late?: DayResult;
}

/** word-tide-table.days/<dayKey>: open information only. */
export interface DayRecord {
  dayKey: string;
  members?: Record<MemberId, DayMember>;
  bothPlayed?: true;
  combined?: number;
  tide?: TideId;
  /** The day has its tide. Written once; `count` is the tally with this day in it, when the day moves it. */
  settled?: true;
  count?: number;
  /** The rewards and posts for the day have gone out. Missing on a settled day: the app was closed in between. */
  paid?: true;
  /** Pearls the day paid, so both reveals can show them. */
  pearls?: number;
}

export type SyncKind = 'same-opener' | 'same-path' | 'close-clock' | 'same-count' | 'level';
export interface SyncMoment {
  kind: SyncKind;
  /** close-clock: whole seconds between the two · same-count: guesses used */
  n?: number;
}
