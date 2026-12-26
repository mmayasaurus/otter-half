// What a match leaves behind: small feats (spec 4.13), the lines of the result card and the learner's hints. Pure.
import type { BreakdownLine, Feat, Seat, TurnRecord } from '@/kits/table-core-kit';
import { COACH, FEATS, PIECE_NAMES } from './content';
import { legalFrom, readFen } from './engine';
import { moveNo, repeats, sideToMove } from './rules';
import type { ChessEvent, ChessMove, ChessState, MoveEvent } from './rules';

const LONG_LETTER = 120;
const MAX_FEATS = 4;

export function featsOf(final: ChessState, turns: readonly TurnRecord<ChessMove, ChessEvent>[]): Feat[] {
  const moves = turns.flatMap((t) => t.events).filter((e): e is MoveEvent => e.t === 'move');
  const feats: Feat[] = [];
  const add = (id: string, line: string, feed: boolean, seat?: Seat): void => void feats.push({ id, line, feed, ...(seat !== undefined ? { seat } : {}) });

  if (final.over?.kind === 'win' && final.over.reason === 'checkmate') {
    const { winner } = final.over;
    add('checkmate', FEATS.checkmate(moveNo(final)), true, winner);
    if (final.odds?.giver === winner) add('odds-win', FEATS.oddsWin(final.odds.piece), true, winner);
  }
  const chosen = moves.find((e) => e.promo && e.promo !== 'q');
  if (chosen) add('underpromotion', FEATS.underpromotion(PIECE_NAMES[chosen.promo!]), true, chosen.seat);
  const mate = moves.findLast((e) => e.mate);
  if (mate && mate.piece === 'p' && !mate.promo) add('pawn-mate', FEATS.pawnMate, false, mate.seat);
  const passing = moves.find((e) => e.ep);
  if (passing) add('in-passing', FEATS.inPassing, false, passing.seat);
  if (final.ply >= LONG_LETTER) add('long-letter', FEATS.longLetter(moveNo(final)), false);
  return feats.slice(0, MAX_FEATS);
}

export const scoreLines = (s: ChessState): BreakdownLine[] => [{ label: 'Pieces taken', values: [s.taken[0].length, s.taken[1].length] }];

/** The first learner line that fits (spec 6.5), or null. */
export function coach(s: ChessState, me: Seat): string | null {
  if (s.over || sideToMove(s) !== me) return null;
  if (s.check) return COACH.check;
  const legal = legalFrom(s.fen);
  if (legal.some((m) => m.promo)) return COACH.promote;
  if (repeats(s) === 2) return COACH.repeat;
  const taken = new Set(readFen(s.fen).men.map((m) => m.cell));
  if (legal.some((m) => taken.has(m.to))) return COACH.capture;
  return s.ply < 4 ? COACH.start : null;
}
