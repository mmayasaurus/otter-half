// The shapes of spec section 5.
import type { PartyLaunch, Stamp } from '@/kits/party-play-kit';

export type MemberId = string;
export type Tier = 1 | 2 | 3;
export type DoodleWord = { text: string; tier: Tier; alts?: string[] };
export interface InkRef { coll: string; id: string }
export type WordSource = 'pack' | 'custom' | 'own';
export type RoundKind = 'ink' | 'clue';
export type RoundPace = 'async' | 'live';

// ---- a round (Match kit) --------------------------------------------------------------------------------------

/** Written once by the drawer; never changes. */
export interface RoundConfig {
  v: 1;
  /** round key: veil key, drawing id, live channel suffix */
  rid: string;
  kind: RoundKind;
  pace: RoundPace;
  tier: Tier;
  /** veiled answer */
  a: string;
  /** veiled alternates joined with '|' */
  alts: string;
  source: WordSource;
  cardId?: string;
  /** bottles; shown only after the round ends */
  authorId?: MemberId;
  ink?: InkRef;
  clue?: string[];
  set?: { id: string; index: number };
  /** server time at which live ink starts */
  liveAt?: number;
}
export type Verdict = 'hit' | 'warm' | 'miss';
export interface Guess { text: string; verdict: Verdict; at: number }
export type RoundOutcome = 'solved' | 'missed' | 'passed' | 'dropped';
export interface RoundState {
  v: 1;
  k: string;
  a: string;
  alts: string;
  tier: Tier;
  maxHints: 0 | 1 | 2;
  guesses: Guess[];
  hints: number[];
  outcome: null | RoundOutcome;
  points: number;
}
export type RoundMove = { t: 'guess'; text: string } | { t: 'hint' } | { t: 'pass' } | { t: 'drop' };

/** What screens see of a round; no Match kit type leaves store/rounds.ts. */
export interface RoundView {
  id: string;
  config: RoundConfig;
  state: RoundState;
  drawerId: MemberId;
  guesserId: MemberId;
  iDraw: boolean;
  myTurn: boolean;
  status: 'active' | 'finished' | 'abandoned';
  moveCount: number;
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
  pending: boolean;
}

// ---- drafts (private) -----------------------------------------------------------------------------------------

export interface OfferWord {
  cardId: string;
  tier: Tier;
  text: string;
  alts: string[];
  category?: string;
  source: 'pack' | 'custom';
  authorId?: MemberId;
}
export type DraftSlot = 'easel' | 'live';
export interface DraftDoc {
  v: 1;
  offer: OfferWord[];
  rerolled: boolean;
  /** index into offer, or the own word */
  pick?: number | 'own';
  own?: string;
  mode: RoundKind;
  rid?: string;
  /** the first stroke or clue character has been made */
  locked?: boolean;
  clue?: string[];
  /** packed, waiting for a connection */
  ready?: boolean;
  ink?: InkRef;
  set?: { id: string; index: number };
  createdAt: number;
}

// ---- live sets ------------------------------------------------------------------------------------------------

export interface LiveSet {
  v: 1;
  createdBy: MemberId;
  createdAt: number;
  updatedAt: number;
  rounds: number;
  drawers: MemberId[];
  roundIds: (string | null)[];
  cursor: number;
  joined: Record<MemberId, number>;
  status: 'open' | 'done';
  endedEarly?: boolean;
  launch?: PartyLaunch;
}

// ---- gallery and totals ---------------------------------------------------------------------------------------

export interface GalleryEntry {
  v: 1;
  kind: RoundKind;
  pace: RoundPace;
  drawer: MemberId;
  guesser: MemberId;
  word: string;
  tier: Tier;
  source: WordSource;
  authorId?: MemberId;
  cardId?: string;
  outcome: 'solved' | 'missed' | 'passed';
  points: number;
  hints: number;
  guesses: Guess[];
  runAfter: number;
  newBest: boolean;
  at: number;
  ink?: InkRef;
  thumb?: string;
  clue?: string[];
  setId?: string;
  /** result viewed and finishPlay done */
  seen?: Record<MemberId, number>;
  /** local day on which that member's quick tier was claimed */
  paid?: Record<MemberId, string>;
  hearts?: Record<MemberId, true>;
  stamp?: Stamp;
}
export interface Tallies {
  v: 1;
  run: number;
  best: number;
  points: number;
  rounds: number;
  solved: number;
  threes: number;
  bottles: number;
  lastAt: number;
}
