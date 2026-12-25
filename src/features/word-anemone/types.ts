// Document shapes and the few types shared across the module.
import type { MemberId, SealedWord, Word } from '@/kits/word-kit';

export type { MemberId, SealedWord, Word };
export type DayKey = string;
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** word-anemone.daily / d.<dayKey> (payload of the stored puzzle) */
export interface RingPayload {
  /** 7 letters, the heart first */
  letters: string;
  packIndex: number;
  requiredCount: number;
  maxScore: number;
  bloomCount: number;
}

/** word-anemone.found.<ringKey> / <word> */
export interface FoundDoc {
  w: Word;
  by: MemberId;
  at: number;
  pts: number;
  /** an everyday word: counts toward the tide */
  req: boolean;
  bloom?: true;
  deep?: true;
  raft?: true;
  /** opened from this member's bud */
  assist?: MemberId;
}

/** word-anemone.me / <ringKey>.<memberId> */
export interface MeDoc {
  ring: string;
  member: MemberId;
  soundingsAt?: number;
  notifiedRank?: number;
  reported?: { finish?: true; together?: true };
  helps?: 0 | 1 | 2;
}

export type FinalWord = [w: string, finder: 0 | 1, flags: number];
export interface DayFinal {
  n: number;
  score: number;
  pct: number;
  rank: Rank;
  members: MemberId[];
  counts: number[];
  points: number[];
  words: FinalWord[];
  soundings: boolean;
  closedAt: number;
  closedBy: MemberId;
}
/** word-anemone.days / <dayKey> */
export interface DayDoc {
  v: 1;
  letters: string;
  max: number;
  requiredCount: number;
  final: DayFinal;
  /** the found documents were tidied away; `final` is all that is left */
  swept?: true;
}

export interface BudPayload {
  prefix: string;
  length: number;
  sealed: SealedWord;
}

export interface GiftPub {
  letters: string;
  requiredCount: number;
  maxScore: number;
  /** length of the secret word */
  len: number;
  sealed: SealedWord;
  genVersion: number;
  dictVersion: string;
}
export interface GiftSecret {
  word: string;
  note?: string;
}
export interface GiftResult {
  words: number;
  pct: number;
  helps: number;
}

export interface ReplayState {
  words: FoundDoc[];
  startedAt: number;
  shown: boolean;
}
