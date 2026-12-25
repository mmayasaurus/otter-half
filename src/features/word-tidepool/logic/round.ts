// One player's round: judging a trace, collecting words, and turning them into a sealed entry and a ghost.
import { checkWord, TRACE_SCORE, type Dictionary } from '@/kits/word-kit';
import { wordFromPath, type LetterGrid } from '@/kits/word-puzzle-kit';
import type { GhostRun } from '@/kits/word-duo-kit';
import { ENTRY_BYTES, GHOST_EVENTS, GRACE_MS } from '../config';
import type { MemberId, TidepoolEntry, WordAt } from './types';

export interface Tally {
  words: WordAt[];
  raw: number;
}
export const EMPTY_TALLY: Tally = { words: [], raw: 0 };

export type Verdict =
  | { type: 'ignore' }
  | { type: 'reject'; reason: 'too-short' | 'repeat' | 'unknown'; word: string; canVouch: boolean }
  | { type: 'accept'; word: string; points: number; deep: boolean };

export interface JudgeContext {
  dict: Dictionary;
  grid: LetterGrid;
  minLength: number;
  /** Words that no longer count: mine in a versus round, everybody's in a shared pool. */
  seen: ReadonlySet<string>;
  /** Server time of the commit. */
  at: number;
  startedAt: number;
  /** null = no clock. */
  endsAt: number | null;
}

/** Spec 4.2, in its order: phase and time, a real path, length, repeat, dictionary. */
export function judge(path: readonly number[], ctx: JudgeContext): Verdict {
  if (ctx.at < ctx.startedAt || (ctx.endsAt !== null && ctx.at > ctx.endsAt + GRACE_MS)) return { type: 'ignore' };
  if (path.length < 2) return { type: 'ignore' };
  const raw = wordFromPath(ctx.grid, path);
  if (raw === null) return { type: 'ignore' };
  const res = checkWord(ctx.dict, raw, { minLength: ctx.minLength, seen: ctx.seen });
  if (res.ok) return { type: 'accept', word: res.word, points: TRACE_SCORE(res.word.length), deep: res.deepFind };
  if (res.word === null) return { type: 'ignore' };
  if (res.reason === 'too-short' || res.reason === 'repeat') return { type: 'reject', reason: res.reason, word: res.word, canVouch: false };
  return { type: 'reject', reason: 'unknown', word: res.word, canVouch: res.canVouch };
}

export function addWord(tally: Tally, word: string, elapsedMs: number): Tally {
  if (tally.words.some(([w]) => w === word)) return tally;
  return { words: [...tally.words, [word, Math.max(0, Math.round(elapsedMs))]], raw: tally.raw + TRACE_SCORE(word.length) };
}

export const seenIn = (tally: Tally): Set<string> => new Set(tally.words.map(([w]) => w));

// ---- the draft kept on this phone -----------------------------------------------------------------------------------

export interface Draft {
  words: WordAt[];
  /** Words the dictionary turned down this round: the ones that may have been asked for. */
  unknown: string[];
  turns: number;
}

/** Reads a stored draft; anything malformed is dropped rather than trusted. */
export function readDraft(value: unknown): Draft | null {
  if (typeof value !== 'object' || value === null) return null;
  const { words, unknown, turns } = value as Partial<Record<keyof Draft, unknown>>;
  if (!Array.isArray(words)) return null;
  return {
    words: words.filter((w): w is WordAt => Array.isArray(w) && typeof w[0] === 'string' && typeof w[1] === 'number'),
    unknown: Array.isArray(unknown) ? unknown.filter((w): w is string => typeof w === 'string') : [],
    turns: typeof turns === 'number' && Number.isInteger(turns) ? turns : 0,
  };
}

export const tallyOf = (words: readonly WordAt[]): Tally => words.reduce((t, [w, at]) => addWord(t, w, at), EMPTY_TALLY);

// ---- finishing ------------------------------------------------------------------------------------------------------

const bytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length;

/**
 * Makes an entry fit the kit's sealed envelope. Words are never dropped while anything else can give way: first the
 * times lose precision, then they go to zero (they are only decoration; the ghost keeps the real ones).
 */
export function fitEntry(entry: TidepoolEntry, max = ENTRY_BYTES): TidepoolEntry {
  if (bytes(entry) <= max) return entry;
  const timed = (f: (t: number) => number): TidepoolEntry => ({ ...entry, words: entry.words.map(([w, t]) => [w, f(t)]) });
  const seconds = timed((t) => Math.round(t / 1000));
  if (bytes(seconds) <= max) return seconds;
  const bare = timed(() => 0);
  while (bytes(bare) > max && bare.words.length > 0) {
    // Beyond roughly 170 words: the cheapest finds make way.
    const shortest = Math.min(...bare.words.map(([w]) => w.length));
    bare.words.splice(bare.words.map(([w]) => w.length).lastIndexOf(shortest), 1);
  }
  return { ...bare, raw: bare.words.reduce((sum, [w]) => sum + TRACE_SCORE(w.length), 0) };
}

export function buildEntry(
  tally: Tally,
  meta: { asked: readonly string[]; startedAt: number; endedAt: number; endedBy: TidepoolEntry['endedBy']; dictVersion: string },
): TidepoolEntry {
  return fitEntry({ v: 1, words: tally.words, asked: [...meta.asked], raw: tally.raw, startedAt: meta.startedAt, endedAt: meta.endedAt, endedBy: meta.endedBy, dictVersion: meta.dictVersion });
}

/** The run as times and running totals, never words, so it may be read before the reveal. */
export function buildGhost(tally: Tally, by: MemberId, durationMs: number): GhostRun {
  let total = 0;
  const events = tally.words.map(([w, t]) => {
    const v = TRACE_SCORE(w.length);
    total += v;
    return { t, k: 'w', v, s: total };
  });
  const last = events[GHOST_EVENTS - 1];
  if (events.length > GHOST_EVENTS && last) {
    last.s = total;
    events.length = GHOST_EVENTS;
  }
  return { by, events, durationMs: Math.max(Math.round(durationMs), events.at(-1)?.t ?? 0), finalScore: total };
}
