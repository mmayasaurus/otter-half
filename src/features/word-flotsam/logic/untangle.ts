// Untangle: ten scrambled words against one stopwatch (spec 4.12).
import { rng } from '@/core/gamekit';
import { sharesStem, type Dictionary, type Word } from '@/kits/word-kit';
import { pickAnswer, scramble } from '@/kits/word-puzzle-kit';
import { SKIP_AFTER_MS, SKIP_PENALTY_MS, STEM_RETRIES, UNTANGLE_CEILING_MS, UNTANGLE_LENGTHS } from '../config';
import { rackName } from './rack';
import { roundOutcome, type Outcome } from './score';
import type { MemberId, UntangleEntry, UntanglePayload, UntangleSummary } from './types';

/** `words` is for tests: the stored puzzle holds the knots only, never what they came from. */
export function makeKnots(dict: Dictionary, seed: number): UntanglePayload & { words: Word[] } {
  const r = rng(seed);
  const next = (): number => r.next();
  const words: Word[] = [];
  for (const length of UNTANGLE_LENGTHS) {
    let word = pickAnswer(dict, next, { length, avoid: new Set(words) });
    for (let n = 0; n < STEM_RETRIES && words.some((w) => sharesStem(word, w)); n++) word = pickAnswer(dict, next, { length, avoid: new Set(words) });
    words.push(word);
  }
  return { scrambles: words.map((w) => scramble(dict, w, next)), name: rackName(seed), words };
}

export function makeUntangle(dict: Dictionary, seed: number): UntanglePayload {
  const { scrambles, name } = makeKnots(dict, seed);
  return { scrambles, name };
}

export interface Knots {
  times: (number | null)[];
  answers: (string | null)[];
  /** Server time at which the knot on the table appeared. */
  since: number;
}

export const startKnots = (startedAt: number): Knots => ({ times: [], answers: [], since: startedAt });
export const knotIndex = (k: Knots): number => k.times.length;
export const isUntangled = (k: Knots, of: number = UNTANGLE_LENGTHS.length): boolean => k.times.length >= of;

export const solveKnot = (k: Knots, answer: string, at: number): Knots => ({
  times: [...k.times, Math.max(0, Math.round(at - k.since))], answers: [...k.answers, answer], since: at,
});

export const maySkip = (k: Knots, at: number): boolean => at - k.since >= SKIP_AFTER_MS;
export const skipKnot = (k: Knots, at: number): Knots => (maySkip(k, at) ? { times: [...k.times, null], answers: [...k.answers, null], since: at } : k);

export const untangleTotal = (elapsedMs: number, skips: number): number => Math.min(Math.max(0, elapsedMs), UNTANGLE_CEILING_MS) + SKIP_PENALTY_MS * skips;

/** Whatever is still knotted counts as skipped. */
export function buildUntangleEntry(k: Knots, meta: { startedAt: number; endedAt: number; endedBy: UntangleEntry['endedBy'] }, of: number = UNTANGLE_LENGTHS.length): UntangleEntry {
  const rest = Array.from({ length: Math.max(0, of - k.times.length) }, () => null);
  const times = [...k.times, ...rest];
  const skips = times.filter((t) => t === null).length;
  const elapsedMs = Math.min(UNTANGLE_CEILING_MS, Math.max(0, Math.round(meta.endedAt - meta.startedAt)));
  return { v: 1, times, answers: [...k.answers, ...rest], skips, elapsedMs, totalMs: untangleTotal(elapsedMs, skips), ...meta };
}

const tenths = (ms: number): number => Math.round(ms / 100);
/** From my side; the lower total wins, to a tenth of a second. */
export const compareUntangle = (mineMs: number, theirsMs: number): Outcome => roundOutcome(-tenths(mineMs), -tenths(theirsMs));

export function summariseUntangle(a: { id: MemberId; entry: UntangleEntry }, b: { id: MemberId; entry: UntangleEntry }): UntangleSummary {
  const outcome = compareUntangle(a.entry.totalMs, b.entry.totalMs);
  return {
    totalMs: { [a.id]: a.entry.totalMs, [b.id]: b.entry.totalMs },
    skips: { [a.id]: a.entry.skips, [b.id]: b.entry.skips },
    winner: outcome === 'draw' ? 'draw' : outcome === 'win' ? a.id : b.id,
  };
}

export function readKnots(value: unknown): Knots | null {
  if (typeof value !== 'object' || value === null) return null;
  const { times, answers, since } = value as Partial<Record<keyof Knots, unknown>>;
  if (!Array.isArray(times) || !Array.isArray(answers) || times.length !== answers.length || typeof since !== 'number') return null;
  return { times: times.map((t) => (typeof t === 'number' ? t : null)), answers: answers.map((a) => (typeof a === 'string' ? a : null)), since };
}

/** 64213 → "1:04.2" */
export function stopwatch(ms: number): string {
  const t = Math.max(0, tenths(ms));
  return `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, '0')}.${t % 10}`;
}
