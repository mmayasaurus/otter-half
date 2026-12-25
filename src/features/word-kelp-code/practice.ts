// Solo practice (spec 4.10) as a pure reducer over one private document per member.
import type { Dictionary, SealedWord, Word } from '@/kits/word-kit';
import { hashSeed, sealWord } from '@/kits/word-kit';
import { forgeRng, pickAnswer } from '@/kits/word-puzzle-kit';
import { MAX_GUESSES, boardFromGuesses, isLen } from './rules';
import type { BoardView, Len } from './rules';

export const RECENT_MAX = 40;

export interface PracticeRun { idx: number; sealed: SealedWord; guesses: Word[]; holdCourse: boolean; letGo?: boolean; reported?: boolean }
export interface PracticeTotals { played: number; cracked: number; dist: number[] }
export interface PracticeDoc {
  v: 1;
  length: Len;
  holdCourse: boolean;
  idx: Record<string, number>;
  run: Record<string, PracticeRun | null>;
  totals: Record<string, PracticeTotals>;
  recent: Record<string, Word[]>;
}

export const emptyPractice = (length: Len = 5, holdCourse = false): PracticeDoc => ({
  v: 1, length, holdCourse, idx: {}, run: {}, totals: {}, recent: {},
});

export const totalsOf = (doc: PracticeDoc, length: Len): PracticeTotals =>
  doc.totals[length] ?? { played: 0, cracked: 0, dist: Array<number>(MAX_GUESSES).fill(0) };

export const runBoard = (run: PracticeRun): BoardView =>
  boardFromGuesses(run.sealed, run.guesses, { holdCourse: run.holdCourse, letGo: run.letGo });

/** Word number `idx` for this member and length: the same on all their devices. */
export function practiceAnswer(dict: Dictionary, memberId: string, length: Len, idx: number, recent: readonly Word[]): Word {
  const seed = hashSeed('word-kelp-code', 'practice', memberId, String(length), String(idx));
  return pickAnswer(dict, forgeRng(seed), { length, avoid: new Set(recent) });
}

/** Lays out the next word of the chosen length. A word in progress stays as it is. */
export function startRun(doc: PracticeDoc, dict: Dictionary, memberId: string, salt: string): PracticeDoc {
  const { length } = doc;
  const current = doc.run[length];
  if (current && runBoard(current).status === 'open') return doc;
  const idx = doc.idx[length] ?? 0;
  const recent = doc.recent[length] ?? [];
  const answer = practiceAnswer(dict, memberId, length, idx, recent);
  return {
    ...doc,
    idx: { ...doc.idx, [length]: idx + 1 },
    run: { ...doc.run, [length]: { idx, sealed: sealWord(answer, salt), guesses: [], holdCourse: doc.holdCourse } },
    recent: { ...doc.recent, [length]: [...recent, answer].slice(-RECENT_MAX) },
  };
}

function settle(doc: PracticeDoc, length: Len, run: PracticeRun): PracticeDoc {
  const next = { ...doc, run: { ...doc.run, [length]: run } };
  const board = runBoard(run);
  if (board.status === 'open') return next;
  const before = totalsOf(doc, length);
  const cracked = board.status === 'cracked';
  const dist = before.dist.map((n, k) => (cracked && k === board.rows.length - 1 ? n + 1 : n));
  return {
    ...next,
    totals: { ...doc.totals, [length]: { played: before.played + 1, cracked: before.cracked + (cracked ? 1 : 0), dist } },
  };
}

function openRun(doc: PracticeDoc, length: Len): PracticeRun | null {
  const run = doc.run[length];
  return run && runBoard(run).status === 'open' ? run : null;
}

/** Adds one checked guess; the totals move on by themselves when it ends the word. */
export function addPracticeGuess(doc: PracticeDoc, length: Len, word: Word): PracticeDoc {
  const run = openRun(doc, length);
  return run && !run.guesses.includes(word) ? settle(doc, length, { ...run, guesses: [...run.guesses, word] }) : doc;
}

/** "Show me": ends the word as a miss. */
export function letGoPractice(doc: PracticeDoc, length: Len): PracticeDoc {
  const run = openRun(doc, length);
  return run ? settle(doc, length, { ...run, letGo: true }) : doc;
}

export function markReported(doc: PracticeDoc, length: Len): PracticeDoc {
  const run = doc.run[length];
  return run ? { ...doc, run: { ...doc.run, [length]: { ...run, reported: true } } } : doc;
}

/** Mean guesses over cracked words, one decimal; null before the first one. */
export function averageOf({ cracked, dist }: PracticeTotals): number | null {
  if (cracked === 0) return null;
  return Math.round((dist.reduce((sum, n, k) => sum + n * (k + 1), 0) / cracked) * 10) / 10;
}

export function lengthOf(raw: string | null | undefined, fallback: Len): Len {
  const n = Number(raw);
  return isLen(n) ? n : fallback;
}
