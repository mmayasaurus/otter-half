// Points, board outcomes and set standings (spec 4.3 and 4.5). Pure and symmetric: both phones get the same answer.
import { TRACE_SCORE } from '@/kits/word-kit';
import type { BoardNo, BoardSummary, MemberId, SetDoc, SetResult, Style, TidepoolEntry } from './types';

export const rawScore = (words: readonly string[]): number => words.reduce((sum, w) => sum + TRACE_SCORE(w.length), 0);

export const byLength = (a: string, b: string): number => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);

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
  const shared = [...setA].filter((w) => setB.has(w)).sort(byLength);
  const onlyA = [...setA].filter((w) => !setB.has(w)).sort(byLength);
  const onlyB = [...setB].filter((w) => !setA.has(w)).sort(byLength);
  const common = style === 'echo' ? 2 * rawScore(shared) : 0;
  return { shared, onlyA, onlyB, scoreA: rawScore(onlyA) + common, scoreB: rawScore(onlyB) + common };
}

export function boardOutcome(scoreA: number, scoreB: number): 'a' | 'b' | 'draw' {
  return scoreA === scoreB ? 'draw' : scoreA > scoreB ? 'a' : 'b';
}

export type EchoTier = 0 | 1 | 2 | 3;
export const ECHO_TIERS = ['Different currents', 'Same tide', 'In tune', 'One mind'] as const;
export function echoTier(shared: number): EchoTier {
  return shared >= 10 ? 3 : shared >= 6 ? 2 : shared >= 3 ? 1 : 0;
}

export const longestOf = (words: readonly string[]): string => [...words].sort(byLength)[0] ?? '';
export const wordsOf = (entry: TidepoolEntry): string[] => entry.words.map(([w]) => w);

/** The compact record of a revealed board. The same document whichever phone writes it. */
export function summarise(a: { id: MemberId; words: readonly string[] }, b: { id: MemberId; words: readonly string[] }, style: Style): BoardSummary {
  const cmp = compareLists(a.words, b.words, style);
  const outcome = boardOutcome(cmp.scoreA, cmp.scoreB);
  return {
    score: { [a.id]: cmp.scoreA, [b.id]: cmp.scoreB },
    raw: { [a.id]: rawScore(a.words), [b.id]: rawScore(b.words) },
    count: { [a.id]: a.words.length, [b.id]: b.words.length },
    shared: cmp.shared.length,
    winner: outcome === 'draw' ? 'draw' : outcome === 'a' ? a.id : b.id,
    best: { [a.id]: longestOf(a.words), [b.id]: longestOf(b.words) },
  };
}

export interface Standing {
  /** Boards 1..complete are all revealed. */
  complete: number;
  wins: Record<MemberId, number>;
  points: Record<MemberId, number>;
  /** The board that settled it, or null while it is open. */
  decidedAfter: BoardNo | null;
  winner: MemberId | 'draw' | null;
}

type Outcome = Pick<BoardSummary, 'score' | 'winner'>;

export function setStanding(length: 1 | 3, outcomes: readonly (Outcome | undefined)[], members: readonly [MemberId, MemberId]): Standing {
  const [a, b] = members;
  const wins: Record<MemberId, number> = { [a]: 0, [b]: 0 };
  const points: Record<MemberId, number> = { [a]: 0, [b]: 0 };
  const standing: Standing = { complete: 0, wins, points, decidedAfter: null, winner: null };
  for (let k = 1; k <= length; k++) {
    const board = outcomes[k - 1];
    if (!board) break;
    standing.complete = k;
    if (standing.decidedAfter !== null) continue; // a bonus board changes nothing
    if (board.winner !== 'draw') wins[board.winner] = (wins[board.winner] ?? 0) + 1;
    for (const id of members) points[id] += board.score[id] ?? 0;
    const lead = Math.max(wins[a], wins[b]);
    const other = Math.min(wins[a], wins[b]);
    if (lead > other + (length - k) || k === length) {
      standing.decidedAfter = k as BoardNo;
      const byWins = wins[a] - wins[b];
      const byPoints = points[a] - points[b];
      const edge = byWins || byPoints;
      standing.winner = edge === 0 ? 'draw' : edge > 0 ? a : b;
    }
  }
  return standing;
}

export function standingOf(set: Pick<SetDoc, 'length' | 'boards'>, members: readonly [MemberId, MemberId]): Standing {
  return setStanding(set.length, [1, 2, 3].slice(0, set.length).map((n) => set.boards?.[String(n)]), members);
}

export function resultOf(standing: Standing, at: number): SetResult | null {
  if (standing.decidedAfter === null || standing.winner === null) return null;
  return { winner: standing.winner, wins: standing.wins, points: standing.points, decidedAfter: standing.decidedAfter, at };
}
