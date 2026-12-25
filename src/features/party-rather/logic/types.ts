// Shapes from spec section 5. Everything here is plain data that lives in documents.
import type { Topic } from '@/kits/party-deck-kit';
import type { MemberId, PartySession, Sealed } from '@/kits/party-play-kit';

export type Pick = 'a' | 'b';
/** Also the pack ids of the deck. */
export type Tone = 'silly' | 'cozy' | 'thorny' | 'whatif';
export const TONES: readonly Tone[] = ['silly', 'cozy', 'thorny', 'whatif'];
export const TONE_LABELS: Record<Tone, string> = { silly: 'Silly', cozy: 'Cozy', thorny: 'Thorny', whatif: 'What if' };

/** The payload of a dilemma card. */
export interface Dilemma { a: string; b: string; lead?: string }

export interface DilemmasConfig { v: 1; tones: Tone[]; count: number }
export interface DilemmaStep {
  cardId: string;
  source: 'pack' | 'custom' | 'ours' | 'saved' | 'reask';
  /** Bottles only; rendered only after that step's reveal. */
  authorId?: MemberId;
  /** Absent for bottles. */
  pack?: Tone;
  lead?: string;
  a: string;
  b: string;
  depth: 1 | 2 | 3;
  topics?: Topic[];
  followUp?: string;
}
/** By seat: x = seat 0, y = seat 1. */
export interface DilemmaRow {
  x: Pick | null; y: Pick | null;
  xGuess?: Pick; yGuess?: Pick;
  xNote?: string; yNote?: string;
}
export interface DilemmaSummary {
  v: 1; kind: 'dilemmas';
  seats: [MemberId, MemberId];
  answered: number; twins: number; insight: [number, number]; discoveries: number;
  /** Step index of the split most worth talking about. */
  sharpest?: number;
  rows: DilemmaRow[];
}

export interface SplitConfig { v: 1; runSeed: string }
export interface SplitPair {
  pool: string; l: string; r: string;
  title: string; lt: string; rt: string;
  topics?: Topic[];
}
export interface SplitStep { pairs: SplitPair[] }
/** picks: one of L, R or - per pair; t: tenths of a second per pair; w: my window in tenths, 0 = untimed. */
export interface SplitAnswer { picks: string; t: number[]; w: number }
export interface SplitSummary {
  v: 1; kind: 'split';
  seats: [MemberId, MemberId];
  same: number; skipped: number;
  /** Pair indexes. */
  talk: number[];
  x: string; y: string;
}

export type DilemmaEntry = Sealed<Pick, Pick>;
export type SplitEntry = Sealed<SplitAnswer>;
export type DilemmaSession = PartySession<DilemmasConfig, DilemmaStep, DilemmaSummary>;
export type SplitSession = PartySession<SplitConfig, SplitStep, SplitSummary>;

export type StampKind = 'funniest' | 'sweetest' | 'unhinged';
/** party-rather.views/<sessionId>.<memberId>: written only by that member. Watched steps live in the session itself. */
export interface ViewDoc {
  finishedAt?: number;
  stamp?: { step: number; kind: StampKind };
  later?: number[];
}

/** party-rather.tallies/raft */
export interface Tallies {
  sessions: number; cards: number; twins: number; called: number; discoveries: number;
  storms: number; stormPairs: number; stormSynced: number; bestSync: number;
}
export interface Counted { at: number; by: MemberId }

/** The member whose id sorts first sits in seat 0, on both phones. */
export function seatsOf(one: MemberId, other: MemberId): [MemberId, MemberId] {
  return one < other ? [one, other] : [other, one];
}
