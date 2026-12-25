// Document shapes and shared types (spec section 5). No runtime code.
export type MemberId = string;
export type BoardKind = 'pool' | 'lagoon';
export type Style = 'clash' | 'echo';
export type Way = 'live' | 'ghost';
export type BoardNo = 1 | 2 | 3;

export interface BoardPayload {
  kind: BoardKind;
  size: 4 | 5;
  /** Row-major; 'qu' is one cell. */
  cells: string[];
  minLength: 3 | 4;
  seconds: number;
  /** Counted when the board was made, so both phones agree on the star marks. */
  commonCount: number;
  maxCommonScore: number;
  name: string;
}

export interface BoardSummary {
  score: Record<MemberId, number>;
  raw: Record<MemberId, number>;
  count: Record<MemberId, number>;
  shared: number;
  winner: MemberId | 'draw';
  /** Longest word each, ties A to Z; '' when there is none. */
  best: Record<MemberId, string>;
}

export interface SetResult {
  winner: MemberId | 'draw';
  wins: Record<MemberId, number>;
  points: Record<MemberId, number>;
  decidedAfter: BoardNo;
  at: number;
}

export interface SetDoc {
  v: 1;
  style: Style;
  board: BoardKind;
  way: Way;
  length: 1 | 3;
  /** Name of board 1. */
  name: string;
  createdBy: MemberId;
  createdAt: number;
  status: 'open' | 'done' | 'banked';
  /** member → board number → when it was submitted. */
  played?: Record<MemberId, Record<string, number>>;
  boards?: Record<string, BoardSummary>;
  result?: SetResult;
  bankedBy?: MemberId;
}

export interface RunDoc {
  round: string;
  member: MemberId;
  way: Way;
  startedAt: number;
  endsAt: number;
  submittedAt?: number;
  /** Rewards and stats for this board have been sent. */
  reported?: boolean;
  /** This member has opened the revealed result. */
  seenAt?: number;
}

export type WordAt = [word: string, tMs: number];

export interface TidepoolEntry {
  v: 1;
  /** Accepted words in the order found. */
  words: WordAt[];
  asked: string[];
  raw: number;
  startedAt: number;
  endedAt: number;
  endedBy: 'clock' | 'early' | 'recovered';
  dictVersion: string;
}

export type CloseReason = 'cleared' | 'both-done' | 'closed-by' | 'expired';
export type Stars = 0 | 1 | 2 | 3;

export interface PoolFinal {
  score: number;
  pct: number;
  stars: Stars;
  cleared: boolean;
  by: Record<MemberId, { count: number; pts: number }>;
  /** finder: index into `members`. */
  words: [word: string, finder: 0 | 1][];
  members: MemberId[];
  longest: string;
}

export interface PoolDoc {
  v: 1;
  board: BoardKind;
  name: string;
  /** maxCommonScore of its board, so the lobby can show stars without loading the board. */
  max: number;
  createdBy: MemberId;
  createdAt: number;
  status: 'open' | 'closed';
  closedAt?: number;
  closedBy?: MemberId;
  reason?: CloseReason;
  final?: PoolFinal;
}

export interface FoundDoc {
  w: string;
  by: MemberId;
  at: number;
  pts: number;
}

export interface DipDoc {
  pool: string;
  member: MemberId;
  spentMs: number;
  done: boolean;
  calm: boolean;
  lastAt: number;
  reported?: boolean;
}

export interface RecordsDoc {
  bestRaw?: Partial<Record<BoardKind, number>>;
  longest?: { w: string; at: number };
  words?: number;
  echoDay?: string;
  echoJoint?: Partial<Record<BoardKind, number>>;
  mostEchoes?: number;
  coopPct?: Partial<Record<BoardKind, number>>;
}

export interface Setup {
  board: BoardKind;
  style: Style | 'coop';
  way: Way;
  length: 1 | 3;
}
