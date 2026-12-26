// Shapes from spec section 5. Everything here is plain data that lives in documents.
import type { Topic } from '@/kits/party-deck-kit';
import type { MemberId, PartySession, Sealed } from '@/kits/party-play-kit';

/** Seat 0 created the session. */
export type Seat = 0 | 1;
export type Stars = 0 | 1 | 2 | 3;
export type Points = 0 | 2 | 3 | 4;
export type PerGiver = 1 | 2 | 3;

/** Payloads of the two decks. */
export interface Ends { left: string; right: string }
export interface SeedWord { word: string }

// ---- Buoy
export interface BuoyConfig { v: 1; perGiver: PerGiver; ours: boolean }
export interface WaveLine extends Ends {
  cardId: string;
  source: 'pack' | 'custom' | 'ours' | 'saved' | 'wildcard' | 'reask';
  /** Bottles only; rendered only in and after the reveal. */
  authorId?: MemberId;
  /** Absent for bottles. */
  pack?: string;
  giver: Seat;
  topics?: Topic[];
}
export type BuoyStep = { phase: 'clues'; lines: WaveLine[] } | { phase: 'marks' };

/** Keys are line indexes; null = passed. */
export type Clues = Record<string, string | null>;
export type Marks = Record<string, number | null>;
export interface ClueSheet { c: Clues }
export interface MarkSheet { m: Marks }

export interface BuoyRow extends Ends {
  giver: Seat; clue: string | null; target: number; mark: number | null; d?: number; points?: Points; authorId?: MemberId;
}
export interface BuoySummary {
  v: 1; kind: 'buoy'; seats: [MemberId, MemberId]; pace: 'async' | 'live';
  rows: BuoyRow[]; scored: number; points: number; of: number; stars: Stars;
  onBuoy: number; openWater: number; widest?: number; full: boolean; best?: boolean;
}

// ---- Echo
export interface EchoConfig { v: 1; seeds: number }
export interface EchoStep { cardId: string; word: string; topics?: Topic[] }
/** [index in x, index in y, joined by near spelling] */
export type EchoPair = [number, number, boolean];
export interface EchoRow { word: string; x: string[] | null; y: string[] | null; pairs: EchoPair[] }
export interface EchoSummary {
  v: 1; kind: 'echo'; seats: [MemberId, MemberId];
  rows: EchoRow[]; answered: number; echoes: number; of: number; stars: Stars; triples: number; full: boolean; best?: boolean;
}

export type Summary = BuoySummary | EchoSummary;
export type BuoySession = PartySession<BuoyConfig, BuoyStep, BuoySummary>;
export type EchoSession = PartySession<EchoConfig, EchoStep, EchoSummary>;
export type EchoEntry = Sealed<string[]>;

// ---- this module's own documents
/** A merge patch drops null values, and a pass is a null: so every value sits in a one-item list. */
export type Boxed<T> = Record<string, [T]>;
/** party-same-wave.drafts/<sessionId>.<memberId>: private to its author. */
export interface DraftDoc { c?: Boxed<string | null>; m?: Boxed<number | null> }
/** party-same-wave.marks/<sessionId>: live pace only; each key is written once, by that line's guesser. */
export interface OpenMarks { m?: Boxed<number | null> }
export type StampKind = 'funniest' | 'sweetest' | 'unhinged';
/** party-same-wave.views/<sessionId>.<memberId>: written only by that member. */
export interface ViewDoc {
  /** Buoy: line indexes. Echo: step indexes. */
  watched?: number[];
  finishedAt?: number;
  stamp?: { line: number; kind: StampKind };
  later?: number[];
}
/** party-same-wave.tallies/raft */
export interface Tallies {
  runs: number; lines: number; points: number; onBuoy: number; bestBuoy: number;
  rounds: number; seeds: number; echoes: number; triples: number; bestEcho: number;
}
export interface Counted { at: number; by: MemberId; best: boolean }

export function unbox<T>(b: Boxed<T> | undefined): Record<string, T> {
  return Object.fromEntries(Object.entries(b ?? {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v[0]]));
}

export const has = (rec: Record<string, unknown> | undefined, key: number): boolean =>
  rec !== undefined && Object.prototype.hasOwnProperty.call(rec, String(key));
