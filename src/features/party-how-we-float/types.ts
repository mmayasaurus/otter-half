// Every shape this feature owns: the quizzes, what a session stores and the shared float card (spec section 5).
import type { Card } from '@/kits/party-deck-kit';
import type { MemberId, PartySession, Sealed } from '@/kits/party-play-kit';

export const MODULE_ID = 'party-how-we-float';
export const TITLE = 'How We Float';
export const READINGS = 'party-how-we-float.readings';
export const MODE = 'quiz';
export const DISCLAIMER = 'For fun, not advice. You two are the experts on you two.';

// ---- quizzes ------------------------------------------------------------------------------------------------

export type LineId = string;
/** 0 is the line's low end, 100 its high end. */
export type At = Record<LineId, number>;

export interface QBase {
  /** '<slug>.qNN'; never reused. */
  id: string;
  text: string;
  /** A noun phrase for results. */
  label: string;
  /** Said out loud afterwards. */
  nudge: string;
  retired?: true;
}
export interface Option { id: string; text: string; at?: At }
export interface Side { text: string; at: At }
export type PickQuestion = QBase & { form: 'pick'; options: Option[] };
export type SlideQuestion = QBase & { form: 'slide'; low: string; high: string; line: LineId; flip?: true };
export type RankQuestion = QBase & { form: 'rank'; items: Option[] };
export type TossQuestion = QBase & { form: 'toss'; a: Side; b: Side };
export type Question = PickQuestion | SlideQuestion | RankQuestion | TossQuestion;

export type Band = 'nearLow' | 'nearMid' | 'nearHigh' | 'apart' | 'opposite';
export const BANDS: readonly Band[] = ['nearLow', 'nearMid', 'nearHigh', 'apart', 'opposite'];
export type Pattern = 'poles' | 'calm' | 'stretch' | 'blend';
export interface Line { id: LineId; low: string; high: string; texts: Record<Band, string> }
export interface Try { id: string; text: string; when: 'any' | { line: LineId; bands: Band[] } }
export interface Opener { title: string; text: string }

export interface LineQuiz {
  kind: 'lines'; id: string; rev: number; slug: string; blurb: string;
  lines: Line[]; questions: Question[]; openers: Record<Pattern, Opener>; tries: Try[];
}
export interface Gesture { id: string; text: string; tryText: string; nudge: string }
export interface FuzzyQuiz { kind: 'fuzzies'; id: string; rev: number; slug: 'fuzzies'; blurb: string; gestures: Gesture[] }
export type Quiz = LineQuiz | FuzzyQuiz;

/** What the shelf knows about a quiz without loading it. `mins`: the kit's own `minutes` tag only allows 1, 3 or 10. */
export type QuizCard = Card<{ text: string; pitch: string; glyph: string; slug: string; mins: number; count: number; lines: string[] }>;

// ---- sessions and answers -------------------------------------------------------------------------------------

export interface FloatConfig { v: 1; quizId: string; quizRev: number }
export type FloatSession = PartySession<FloatConfig, string>;
export const RATE_STEP = 'fuzzies.rate';
export const GUESS_STEP = 'fuzzies.guess';

export type Three = [string, string, string];
export type Rating = 0 | 1 | 2 | 3;
export type FloatAnswer =
  | { k: 'pick'; opt: string }
  | { k: 'pick'; other: string }
  | { k: 'slide'; v: number }
  | { k: 'rank'; top: Three }
  | { k: 'toss'; opt: 'a' | 'b' }
  | { k: 'rate'; r: Record<string, Rating>; own?: string }
  | { k: 'guess'; top: Three };
export type Entry = Sealed<FloatAnswer>;

// ---- the shared card -------------------------------------------------------------------------------------------

export interface Said { a: FloatAnswer; note?: string }
export interface Warm { top: string[]; own?: string; guess?: string[]; tryId?: string }
export interface Reading {
  v: 1;
  quizId: string;
  quizRev: number;
  at: number;
  answers: Record<string, Record<MemberId, Said>>;
  places: Record<LineId, Record<MemberId, number>>;
  tryId?: string;
  warm?: Record<MemberId, Warm>;
  /** Merged later, never written by buildReading. */
  tried?: { by: MemberId; at: number } | null;
  removed?: true;
}
/** What is left of a card after "Let it drift off": the content fields are gone. */
export type StoredReading = Pick<Reading, 'v' | 'quizId' | 'quizRev' | 'at'> & Partial<Reading>;
