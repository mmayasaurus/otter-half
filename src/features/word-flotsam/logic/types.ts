import type { GhostEvent } from '@/kits/word-duo-kit';

export type MemberId = string;
export type Style = 'clash' | 'echo';
export type Way = 'ghost' | 'live';
export type RoundKind = 'rack' | 'untangle';

// Payloads, summaries, entries and documents are `type`s: only those count as plain JSON for the SDK's generics.

export type RackPayload = {
  /** Seven lowercase letters in their starting order, which never spells a word. */
  letters: string[];
  seconds: number;
  /** Common words per length: { '4': 11, '5': 6, '6': 3, '7': 1 }. */
  byLength: Record<string, number>;
  commonCount: number;
  maxCommonScore: number;
  catchCount: number;
  name: string;
};
export type UntanglePayload = { scrambles: string[]; name: string };

export type RackSummary = {
  score: Record<MemberId, number>;
  raw: Record<MemberId, number>;
  count: Record<MemberId, number>;
  shared: number;
  winner: MemberId | 'draw';
  caught: Record<MemberId, boolean>;
  best: Record<MemberId, string>;
};
export type UntangleSummary = {
  totalMs: Record<MemberId, number>;
  skips: Record<MemberId, number>;
  winner: MemberId | 'draw';
};

export type RoundDoc = {
  v: 1;
  kind: RoundKind;
  name: string;
  /** null for an untangle */
  style: Style | null;
  way: Way;
  createdBy: MemberId;
  createdAt: number;
  status: 'open' | 'done' | 'banked';
  /** When each member sealed theirs. */
  played?: Record<MemberId, number>;
  challenge?: { by: MemberId; tease: string | null; at: number };
  summary?: RackSummary | UntangleSummary;
  /** Set once, by compare-and-set: that phone sends the events about the two of us. */
  pairReported?: MemberId;
  bankedBy?: MemberId;
  /** Live "Another rack": the round that follows. */
  next?: string;
};

export type RunDoc = {
  round: string;
  member: MemberId;
  way: Way;
  startedAt: number;
  endsAt: number;
  submittedAt?: number;
  /** I have watched the haul. */
  seenAt?: number;
  /** Sent on from a Solo run, which has counted its words already. */
  fromSolo?: boolean;
  reported?: boolean;
};

export type FlotsamEntry = {
  v: 1;
  /** In the order found. */
  words: string[];
  raw: number;
  /** ms from the start to my first seven-letter word */
  catchAt: number | null;
  startedAt: number;
  endedAt: number;
  endedBy: 'clock' | 'early' | 'recovered';
  dictVersion: string;
};
export type UntangleEntry = {
  v: 1;
  /** ms spent on each of the ten; null = skipped */
  times: (number | null)[];
  answers: (string | null)[];
  skips: number;
  elapsedMs: number;
  totalMs: number;
  startedAt: number;
  endedAt: number;
  endedBy: 'done' | 'ceiling' | 'recovered';
};

export type SoloRow = {
  name: string;
  letters: string;
  /** The seven-letter word I found first. */
  caught: string | null;
  /** The one that got away, when I found none. */
  got: string | null;
  points: number;
  best: string;
};
export type SoloRunDoc = {
  by: MemberId;
  at: number;
  calm: boolean;
  cleared: number;
  played: number;
  score: number;
  /** At most 40; later racks are only counted. */
  racks: SoloRow[];
  longest: string;
  /** It beat my best when it ended. */
  best?: boolean;
  /** All words and catches of the run, for the lifetime counters. */
  words: number;
  /** Rack numbers of which every common word was found. */
  swept?: number[];
  /** Deep finds of the run. */
  deep?: string[];
  reported?: boolean;
};

export type RecordsDoc = {
  bestRaw?: number;
  bestSolo?: { cleared: number; score: number; runId: string; at: number };
  bestUntangleMs?: number;
  catches?: number;
  words?: number;
  longest?: { w: string; at: number };
  bestJointEcho?: number;
};

export type Setup = { kind: RoundKind; style: Style; way: Way };

/** A document with its id. */
export interface Row<T> {
  id: string;
  data: T;
}

/** What one member has made of a rack so far. */
export interface Haul {
  words: string[];
  raw: number;
  catchAt: number | null;
  /** Times and running totals, never words: what the partner will race. */
  ghost: GhostEvent[];
}
