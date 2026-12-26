// The story of a finished game: what the analysis says, boiled down to one small document.
import { checkStructure, colOf, decodeMove, encodeMove, rowOf, searchMoves } from '@/kits/word-tiles-kit';
import type { GameAnalysis, MoveReview, ScoredMove, Seat, SeatReview, TileLexicon, TileState } from '@/kits/word-tiles-kit';
import { MISSED_GAP } from '../config';
import { copy } from '../data/copy';
import type { Who } from '../data/copy';
import { replayCached } from './defs';
import type { RaftStored } from './defs';
import type { GameKind } from './view';

export interface Missed {
  index: number;
  seat: Seat;
  playedScore: number;
  bestScore: number;
  /** The better play, as a log code. */
  bestCode: string;
  bestWord: string;
}
export interface RecapDoc {
  v: 1;
  kind: GameKind;
  lexVersion: string;
  by: string;
  at: number;
  moves: [played: number, best: number, quality: number][];
  bySeat: [SeatReview, SeatReview];
  /** versus: seat 0, seat 1 · solo: the human · coop: the pair */
  missed: (Missed | null)[];
}

/** The turn of a seat that left the most behind (earliest on ties); null when nothing big got away. */
export function biggestGap(perMove: readonly MoveReview[], seat: Seat): MoveReview | null {
  let worst: MoveReview | null = null;
  for (const r of perMove) if (r.seat === seat && r.gap > (worst?.gap ?? 0)) worst = r;
  return worst && worst.gap >= MISSED_GAP ? worst : null;
}

const toMissed = (review: { index: number; seat: Seat; playedScore: number }, best: ScoredMove): Missed => ({
  index: review.index, seat: review.seat, playedScore: review.playedScore,
  bestScore: best.score, bestCode: encodeMove(best.move), bestWord: best.words[0]!.word,
});

export function missedPlays(analysis: GameAnalysis, stored: RaftStored, kind: GameKind, humanSeat: Seat, lex: TileLexicon): (Missed | null)[] {
  const top = analysis.bestMissed;
  if (kind === 'coop') {
    // Two apart is not "the one that got away", whoever missed it.
    return [top && top.gap >= MISSED_GAP ? toMissed({ index: top.index, seat: top.seat, playedScore: top.played.score }, top.best) : null];
  }
  const seats: Seat[] = kind === 'solo' ? [humanSeat] : [0, 1];
  return seats.map((seat) => {
    const worst = biggestGap(analysis.perMove, seat);
    if (!worst) return null;
    const best = top?.index === worst.index ? top.best : searchMoves(replayCached({ ...stored, log: stored.log.slice(0, worst.index) }), lex, { limit: 1 }).moves[0];
    return best ? toMissed(worst, best) : null;
  });
}

export function recapDoc(
  analysis: GameAnalysis,
  o: { stored: RaftStored; kind: GameKind; humanSeat: Seat; lex: TileLexicon; by: string; at: number },
): RecapDoc {
  return {
    v: 1, kind: o.kind, lexVersion: o.lex.version, by: o.by, at: o.at,
    moves: analysis.perMove.map((r) => [r.playedScore, r.bestScore, Math.round(r.rackQuality)]),
    bySeat: analysis.bySeat,
    missed: missedPlays(analysis, o.stored, o.kind, o.humanSeat, o.lex),
  };
}

export type Lean = 'ahead' | 'level' | 'behind';
const lean = (diff: number, level: number): Lean => (Math.abs(diff) < level ? 'level' : diff > 0 ? 'ahead' : 'behind');

/** One sentence from the pair "how much was found" and "how kind the bag was". */
export function choicesLine(bySeat: readonly [SeatReview, SeatReview], winner: Seat | 'draw' | null, who: readonly [Who, Who]): string {
  if (winner === 'draw' || winner === null) return copy.recap.draw;
  const [w, l] = [bySeat[winner], bySeat[winner === 0 ? 1 : 0]];
  const line = copy.recap.matrix[lean(w.found - l.found, 5)][lean(w.luck - l.luck, 6)];
  return line(who[winner], who[winner === 0 ? 1 : 0], w.found, l.found);
}

export const pairFound = (bySeat: readonly [SeatReview, SeatReview]): number => {
  const possible = bySeat[0].possible + bySeat[1].possible;
  return possible === 0 ? 100 : Math.round((100 * (bySeat[0].played + bySeat[1].played)) / possible);
};
export const buildChoicesLine = (bySeat: readonly [SeatReview, SeatReview]): string =>
  copy.recap.build.find((b) => pairFound(bySeat) >= b.from)!.line;

/** The position a better play was missed in, and that play scored. */
export function missedPlay(m: Missed, stored: RaftStored): { before: TileState; best: ScoredMove } | null {
  const before = replayCached({ ...stored, log: stored.log.slice(0, m.index) });
  const check = checkStructure(before, decodeMove(m.bestCode));
  return check.ok ? { before, best: check.scored } : null;
}

export function missedCaption(m: Missed, stored: RaftStored, who: Who): string {
  const entry = replayCached(stored).history[m.index]!;
  const best = m.bestWord.toUpperCase();
  if (entry.move.kind !== 'place') return copy.recap.missedIdle(m.index + 1, who, entry.move.kind === 'swap' ? 'swapped' : 'passed', best, m.bestScore);
  const [first = 0, next = 0] = missedPlay(m, stored)?.best.words[0]?.cells ?? [];
  const across = rowOf(first) === rowOf(next);
  const where = copy.recap.where((across ? rowOf(first) : colOf(first)) + 1, across);
  return copy.recap.missed(m.index + 1, who, entry.words[0]!.word.toUpperCase(), m.playedScore, best, where, m.bestScore);
}
