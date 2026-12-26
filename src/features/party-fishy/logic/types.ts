// Shapes from spec section 5. Everything here is plain data that lives in documents.
import type { Card, Topic } from '@/kits/party-deck-kit';
import type { MemberId, PartySession, Sealed } from '@/kits/party-play-kit';

export type { MemberId, Topic };
export type FactStyle = 'lower' | 'title';
export type FactKind = 'word' | 'phrase' | 'number' | 'name';
export type Difficulty = 1 | 2 | 3;

// ---- content --------------------------------------------------------------------------------------------------

export const FACT_CATEGORIES = ['animals', 'words', 'land', 'water', 'plants', 'names', 'sky', 'body', 'food'] as const;
export type FactCategory = (typeof FACT_CATEGORIES)[number];

export interface FishyFact {
  /** The stem: one sentence with exactly one blank, written as '____'. */
  text: string;
  answer: string;
  /** Other acceptable forms of the truth, for the truth check only. */
  alts?: string[];
  decoys: [string, string, string];
  payoff: string;
  style: FactStyle;
  kind: FactKind;
  /** How guessable the truth is among the decoys (Barnacle: 85 / 60 / 35%). */
  difficulty: Difficulty;
  stability: 'timeless' | 'slow';
}
export type FactCard = Card<FishyFact>;

export interface TaleCategory { text: string; nudge: string }
export type CategoryCard = Card<TaleCategory>;

/** A dealt fact, frozen into the session so both phones show the same thing whatever their app version. */
export interface FactSnap {
  id: string; text: string; answer: string; alts?: string[]; decoys: [string, string, string]; payoff: string;
  style: FactStyle; kind: FactKind; difficulty: Difficulty; category: string; topics?: Topic[];
}

// ---- Fishy Facts ------------------------------------------------------------------------------------------------

export type OptionId = 'T' | 'P' | 'D0' | 'D1' | 'D2';
export interface FactsConfig { v: 1; flow: 'batch' | 'fact'; facts: FactSnap[] }
export interface FactsStep { ph: 'w' | 'p'; f: number }
export interface Fake { fake: string }
export interface Guess { pick: OptionId }
/** What a sealed step of a round can hold; null = no fake, or a skipped pick. */
export type FactsAnswer = Fake | Guess;
export type FactsEntry = Sealed<FactsAnswer>;

/** One fact by seat: x = seat 0, y = seat 1. */
export interface FactRow {
  f: number; id: string; counted: boolean; twin: boolean;
  xFake: string | null; yFake: string | null; xPick: OptionId | null; yPick: OptionId | null;
  xPts: number; yPts: number;
}
export interface FactsSummary {
  v: 1; kind: 'facts'; seats: [MemberId, MemberId]; played: number;
  pts: [number, number]; truths: [number, number]; landed: [number, number]; house: [number, number];
  together: number; winner: 0 | 1 | 'draw'; rows: FactRow[];
}
export type FactsSession = PartySession<FactsConfig, FactsStep, FactsSummary>;

// ---- Tall Tails -------------------------------------------------------------------------------------------------

export type Three = 0 | 1 | 2;
export type Stake = 1 | 2 | 3;
export type Statements = [string, string, string];
export interface TailsConfig { talesEach: 1 | 3 }
export interface TaleCat { id: string; text: string; topics?: Topic[] }
export interface Tale {
  cat: TaleCat;
  /** In display order, which is not the order they were typed in. */
  s: Statements;
  pick?: Three; stake?: Stake; fib?: Three;
  passed?: true;
}
export interface TailsState { v: 1; n: number; k: number; phase: 'tell' | 'guess' | 'over'; tales: Tale[]; fins: [number, number] }
export type TailsMove =
  | { t: 'tell'; cat: TaleCat; s: Statements }
  | { t: 'guess'; pick: Three; stake: Stake; fib: Three }
  | { t: 'pass' };

// ---- documents of this module -------------------------------------------------------------------------------------

export type StampKind = 'funniest' | 'sweetest' | 'unhinged';
export interface ViewDoc {
  stamp?: { f: number; kind: StampKind }; later?: true;
  /** I have reached the end of this round, and my finish went through. */
  finishedAt?: number;
}
export interface SoloRun {
  v: 1; by: MemberId; startedAt: number; facts: FactSnap[];
  /** Grows by one per answered fact; null = skipped. */
  picks: (OptionId | null)[];
  done?: true;
}
export type TaleSecret = { fib: Three } | { pick: Three; stake: Stake };
export interface DraftCat { id: string; text: string; nudge: string; topics?: Topic[] }
export interface TaleDraft {
  cats: DraftCat[]; spin: number; s: Statements; fibIndex: Three | null; talesEach?: 1 | 3;
  /** The set this tale opened, once it exists (new sets only): a second try carries on there. */
  matchId?: string;
  /** After sending: where the fib ended up, kept so a lost secret can be written again. */
  sent?: true; fib?: Three;
}
export interface TailView {
  seen: number[]; more?: Record<string, Three>; stamps?: Record<string, StampKind>;
  /** My side of the finished set is paid and counted. */
  settledAt?: number;
}
export interface RoundRecord {
  at: number; seats: [MemberId, MemberId]; summary: FactsSummary;
  facts: { id: string; text: string; answer: string; payoff: string; decoys?: [string, string, string]; style?: FactStyle; kind?: FactKind }[];
}
export interface TaleBook { at: number; players: [MemberId, MemberId]; fins: [number, number]; tales: Tale[];
  /** Who told each of them, by seat: passed tales are not kept, so the order alone would not say. */
  by?: (0 | 1)[];
}
export interface RaftTally {
  rounds: number; facts: number; together: number; bestTogether: number; draws: number; sets: number; tales: number; setDraws: number;
}
export interface MemberTally {
  pts: number; truths: number; landed: number; roundsWon: number; fins: number; caught: number; setsWon: number;
}
export interface Counted { at: number; by: MemberId }

/** Seat 0 is the member whose id sorts first, on both phones. */
export function seatsOf(a: MemberId, b: MemberId): [MemberId, MemberId] { return a < b ? [a, b] : [b, a]; }
