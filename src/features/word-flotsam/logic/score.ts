// Two hauls side by side: what is shared, what each is worth, who takes the rack (spec 4.4).
import { TRACE_SCORE } from '@/kits/word-kit';
import type { FlotsamEntry, MemberId, RackSummary, Style } from './types';

export const points = (word: string): number => TRACE_SCORE(word.length);
export const rawScore = (words: readonly string[]): number => words.reduce((sum, w) => sum + points(w), 0);

/** Longest first, then a to z. */
export const byLongest = (a: string, b: string): number => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);
export const sortWords = (words: Iterable<string>): string[] => [...words].sort(byLongest);
export const longestOf = (words: readonly string[]): string => sortWords(words)[0] ?? '';

export interface Comparison {
  shared: string[];
  onlyA: string[];
  onlyB: string[];
  scoreA: number;
  scoreB: number;
}

export function compareLists(a: readonly string[], b: readonly string[], style: Style): Comparison {
  const setA = new Set(a);
  const setB = new Set(b);
  const shared = sortWords([...setA].filter((w) => setB.has(w)));
  const onlyA = sortWords([...setA].filter((w) => !setB.has(w)));
  const onlyB = sortWords([...setB].filter((w) => !setA.has(w)));
  const both = style === 'echo' ? 2 * rawScore(shared) : 0;
  return { shared, onlyA, onlyB, scoreA: rawScore(onlyA) + both, scoreB: rawScore(onlyB) + both };
}

export type Outcome = 'win' | 'loss' | 'draw';
export const roundOutcome = (mine: number, theirs: number): Outcome => (mine === theirs ? 'draw' : mine > theirs ? 'win' : 'loss');

export const ECHO_TIERS = ['Two tidelines', 'Same stretch of sand', 'In step', 'One haul'] as const;
export const TOP_TIER = 3;
export const echoTier = (shared: number): 0 | 1 | 2 | 3 => (shared >= 13 ? 3 : shared >= 8 ? 2 : shared >= 4 ? 1 : 0);

/** What neither of us saw: everyday words first, then the small fry and the deep water. */
export function missedWords(
  solution: { all: readonly string[]; common: readonly string[] }, found: Iterable<string>, isDenied: (word: string) => boolean = () => false,
): { common: string[]; rest: string[] } {
  const seen = new Set(found);
  const known = new Set(solution.common);
  const left = solution.all.filter((w) => !seen.has(w) && !isDenied(w));
  return { common: sortWords(left.filter((w) => known.has(w))), rest: sortWords(left.filter((w) => !known.has(w))) };
}

type Side = { id: MemberId; entry: Pick<FlotsamEntry, 'words' | 'catchAt'> };

/** The same from either phone, whichever writes it. */
export function summariseRack(a: Side, b: Side, style: Style): RackSummary {
  const cmp = compareLists(a.entry.words, b.entry.words, style);
  const pair = <T>(of: (side: Side, score: number) => T): Record<MemberId, T> => ({ [a.id]: of(a, cmp.scoreA), [b.id]: of(b, cmp.scoreB) });
  return {
    score: pair((_, score) => score),
    raw: pair((s) => rawScore(s.entry.words)),
    count: pair((s) => s.entry.words.length),
    shared: cmp.shared.length,
    winner: cmp.scoreA === cmp.scoreB ? 'draw' : cmp.scoreA > cmp.scoreB ? a.id : b.id,
    caught: pair((s) => s.entry.catchAt !== null),
    best: pair((s) => longestOf(s.entry.words)),
  };
}

export interface CatchRow {
  word: string;
  mine: boolean;
  theirs: boolean;
  /** When it was somebody's first whole word: ms from their start. */
  mineAt: number | null;
  theirsAt: number | null;
}
/** Every whole word of the rack with its finders: shared ones first, then found ones, then the rest from a to z. */
export function catchRows(fullLength: readonly string[], mine: Side['entry'], theirs: Side['entry']): CatchRow[] {
  const length = fullLength[0]?.length ?? 7;
  const whole = (s: Side['entry']): string[] => s.words.filter((w) => w.length === length);
  const [a, b] = [whole(mine), whole(theirs)];
  const weight = (r: CatchRow): number => Number(r.mine) + Number(r.theirs);
  return [...new Set([...fullLength, ...a, ...b])]
    .map((word) => ({
      word, mine: a.includes(word), theirs: b.includes(word), mineAt: a[0] === word ? mine.catchAt : null, theirsAt: b[0] === word ? theirs.catchAt : null,
    }))
    .sort((x, y) => weight(y) - weight(x) || (x.word < y.word ? -1 : 1));
}
