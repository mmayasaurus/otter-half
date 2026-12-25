// Generic helpers for boards: turn / result copy and last-move highlight data. Pure.
import type { MatchDoc, MatchResult, MatchStatus, MoveRecord, Seat, Turn } from './game';
import { mayMove, otherSeat, outcomeFor } from './logic';

export type BannerTone = 'you' | 'them' | 'good' | 'bad' | 'neutral';

export interface TurnBanner {
  tone: BannerTone;
  title: string;
  detail?: string;
}

export interface BannerInput {
  status: MatchStatus;
  turn: Turn;
  result: MatchResult | null;
  /** null = watching. */
  mySeat: Seat | null;
  opponentName: string;
  opponentIsAi?: boolean;
  coop?: boolean;
  /** The AI move is being computed. */
  thinking?: boolean;
  /** In a simultaneous turn: I have locked in my move. */
  sealed?: boolean;
  /** In a simultaneous turn: the other seat has locked in theirs. */
  opponentSealed?: boolean;
}

/** The one-line status every match screen shows: whose move it is, or how the game ended. */
export function turnBanner(input: BannerInput): TurnBanner {
  const { status, turn, result, mySeat, opponentName: name } = input;
  if (status === 'abandoned') return { tone: 'neutral', title: 'This game was called off', detail: 'No result was recorded.' };
  if (status === 'finished') return resultBanner(result, mySeat, name, Boolean(input.coop), Boolean(input.opponentIsAi));
  if (mySeat === null) return { tone: 'neutral', title: 'You are watching this one' };
  if (turn === 'both') {
    if (input.sealed) return { tone: 'them', title: 'Locked in', detail: `Waiting for ${name} to choose.` };
    return {
      tone: 'you',
      title: 'Choose your move',
      detail: input.opponentSealed ? `${name} has already chosen.` : `${name} is choosing at the same time.`,
    };
  }
  if (mayMove(turn, mySeat)) return { tone: 'you', title: 'Your move' };
  if (input.opponentIsAi) return { tone: 'them', title: `${name} is thinking…` };
  return { tone: 'them', title: `${possessive(name)} move`, detail: 'They will see it is their turn.' };
}

function resultBanner(result: MatchResult | null, mySeat: Seat | null, name: string, coop: boolean, vsAi: boolean): TurnBanner {
  const outcome = outcomeFor(result, mySeat);
  const resigned = result?.reason === 'resign';
  const score = result?.scores && mySeat !== null ? `${result.scores[mySeat]} – ${result.scores[otherSeat(mySeat)]}` : undefined;
  if (!result || outcome === null) return { tone: 'neutral', title: 'Game over', detail: score };
  if (coop) {
    return outcome === 'win'
      ? { tone: 'good', title: 'You did it — together!', detail: score }
      : { tone: 'neutral', title: 'So close — not this time', detail: resigned ? 'This one was put down early.' : score };
  }
  if (outcome === 'draw') return { tone: 'neutral', title: 'It is a tie', detail: score ?? 'Nobody blinked.' };
  if (outcome === 'win') {
    return { tone: 'good', title: 'You won!', detail: resigned ? `${name} bowed out.` : score };
  }
  if (resigned) return { tone: 'bad', title: 'You bowed out', detail: `This one goes to ${name}.` };
  return { tone: 'bad', title: `${name} won`, detail: score ?? (vsAi ? 'The otter looks very pleased.' : 'Next one is yours.') };
}

/** "Sam's" / "Chris'". */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

export interface LastMoveInfo<M> {
  /** The latest move (in a simultaneous step: seat 1's half). */
  move: M;
  seat: Seat;
  /** It was my own move. */
  mine: boolean;
  /** 1-based move number. */
  n: number;
  at: number;
  /** Every record of the latest step: one, or both halves of a simultaneous step. */
  step: MoveRecord<M>[];
}

/** The latest move of a match with who made it — the data for a last-move highlight. */
export function lastMoveInfo<S, M, C>(match: Pick<MatchDoc<S, M, C>, 'lastMove' | 'history'>, mySeat: Seat | null): LastMoveInfo<M> | null {
  const last = match.lastMove;
  if (!last) return null;
  const step = match.history.filter((h) => h.n === last.n);
  return { move: last.move, seat: last.seat, mine: last.seat === mySeat, n: last.n, at: last.at, step: step.length ? step : [last] };
}

/**
 * Cells to highlight for the latest step: `keysOf` turns a move into the cell keys it touched.
 *   const marked = highlightKeys(lastMove, (m) => [m.from, m.to]);   marked.has(cellKey)
 */
export function highlightKeys<M>(
  info: LastMoveInfo<M> | MoveRecord<M> | null | undefined,
  keysOf: (move: M, seat: Seat) => readonly (string | number)[],
): Set<string> {
  const out = new Set<string>();
  if (!info) return out;
  const records = 'step' in info ? info.step : [info];
  for (const rec of records) for (const key of keysOf(rec.move, rec.seat)) out.add(String(key));
  return out;
}

/** "Move 12" — the number of the move about to be played (or "12 moves" once the game is over). */
export function moveLabel(match: Pick<MatchDoc, 'moveCount' | 'status'>): string {
  if (match.status !== 'active') return match.moveCount === 1 ? '1 move' : `${match.moveCount} moves`;
  return `Move ${match.moveCount + 1}`;
}
