// Take the wheel and pass the level: who may ask, the helper's three free moves, and the recomputed replay.
import {
  applyMove, deserializeState, serializeState, withExtraMoves,
  type Move, type MoveTally, type SgState, type Step,
} from '@/kits/arcade-seaglass-kit';
import { HELP_MOVES, RETURNED_KEEP_MS } from './constants';
import type { HelpDraftDoc, RescueDoc, RescueStatus } from './types';

/** An open request past its 72 hours has drifted, whether or not anyone has written that down yet. */
export function isDrifted(rescue: Pick<RescueDoc, 'status' | 'expiresAt'>, now: number): boolean {
  return rescue.status === 'open' && now > rescue.expiresAt;
}
export function effectiveStatus(rescue: Pick<RescueDoc, 'status' | 'expiresAt'>, now: number): RescueStatus {
  return isDrifted(rescue, now) ? 'drifted' : rescue.status;
}
export function isOpen(rescue: Pick<RescueDoc, 'status' | 'expiresAt'>, now: number): boolean {
  return effectiveStatus(rescue, now) === 'open';
}

/** The author's phone tidies away finished requests once they are old. */
export function canForget(rescue: RescueDoc, now: number): boolean {
  const status = effectiveStatus(rescue, now);
  const finished = status === 'cancelled' || status === 'drifted' || status === 'done' || (status === 'returned' && rescue.seen === true);
  return finished && now - (rescue.returnedAt ?? rescue.createdAt) > RETURNED_KEEP_MS;
}

export type WheelBlock = 'no-partner' | 'not-playing' | 'no-moves' | 'used' | 'other-open';
export function canAskWheel(q: {
  hasPartner: boolean; status: SgState['status']; movesLeft: number; wheelUsed: boolean; otherOpenWheel: boolean;
}): { ok: true } | { ok: false; why: WheelBlock } {
  if (!q.hasPartner) return { ok: false, why: 'no-partner' };
  if (q.wheelUsed) return { ok: false, why: 'used' };
  if (q.otherOpenWheel) return { ok: false, why: 'other-open' };
  if (q.status !== 'playing') return { ok: false, why: 'not-playing' };
  if (q.movesLeft < 1) return { ok: false, why: 'no-moves' };
  return { ok: true };
}

export type PassBlock = 'no-partner' | 'cleared' | 'already';
export function canPass(q: { hasPartner: boolean; cleared: boolean; openPass: boolean }):
  { ok: true } | { ok: false; why: PassBlock } {
  if (!q.hasPartner) return { ok: false, why: 'no-partner' };
  if (q.cleared) return { ok: false, why: 'cleared' };
  if (q.openPass) return { ok: false, why: 'already' };
  return { ok: true };
}

export interface HelpResult { state: SgState; steps: Step[]; tally: MoveTally; counted: boolean; }

/**
 * One free move: lend a single move, apply, and count it only if it was a real move. Lending first keeps
 * `movesLeft` identical to what was sent, and keeps the finale honest if this move clears the level.
 */
export function helpMove(state: SgState, move: Move): HelpResult {
  if (state.status !== 'playing') {
    return { state, steps: [{ t: 'invalid', a: move.a, b: move.b, why: 'not-playing' }], tally: applyMove(state, move).tally, counted: false };
  }
  const r = applyMove(withExtraMoves(state, 1), move);
  if (!r.tally.valid || r.steps[0]?.t === 'invalid') return { state, steps: r.steps, tally: r.tally, counted: false };
  return { state: r.state, steps: r.steps, tally: r.tally, counted: true };
}

export interface HelpRun { state: SgState; moves: Move[]; }

/** Rebuild the helper's board from the board that was sent and the counted moves so far. */
export function runHelp(before: SgState | string, moves: readonly Move[]): HelpRun {
  let state = typeof before === 'string' ? deserializeState(before) : before;
  const kept: Move[] = [];
  for (const move of moves.slice(0, HELP_MOVES)) {
    const r = helpMove(state, move);
    if (!r.counted) break;                 // a stored move that no longer applies ends the run there
    state = r.state;
    kept.push({ a: move.a, b: move.b });
  }
  return { state, moves: kept };
}

export type HelpReject = 'limit' | 'finished';
export type AddHelp =
  | { ok: true; run: HelpRun; steps: Step[]; tally: MoveTally; counted: boolean }
  | { ok: false; why: HelpReject };

/** At most three counted moves, and none once the board has left 'playing'. An invalid swap changes nothing. */
export function addHelpMove(run: HelpRun, move: Move): AddHelp {
  if (run.state.status !== 'playing') return { ok: false, why: 'finished' };
  if (run.moves.length >= HELP_MOVES) return { ok: false, why: 'limit' };
  const r = helpMove(run.state, move);
  if (!r.counted) return { ok: true, run, steps: r.steps, tally: r.tally, counted: false };
  return { ok: true, run: { state: r.state, moves: [...run.moves, { a: move.a, b: move.b }] }, steps: r.steps, tally: r.tally, counted: true };
}

export function helpMovesLeft(run: HelpRun): number {
  return run.state.status === 'playing' ? HELP_MOVES - run.moves.length : 0;
}
export function helpFinished(run: HelpRun): boolean { return helpMovesLeft(run) === 0; }

export function draftFor(rid: string, run: HelpRun): HelpDraftDoc { return { rid, moves: run.moves }; }

export interface ReplayFrame { move: Move; state: SgState; steps: Step[]; tally: MoveTally; }
export interface Replay {
  start: SgState;
  frames: ReplayFrame[];
  /** The board the requester continues from: `after` itself when the recomputation does not reproduce it. */
  final: SgState;
  /** false = the moves did not reproduce `after` byte for byte; the replay is skipped. */
  faithful: boolean;
}

/** The replay is recomputed, never stored: start from `before`, apply each helper move, compare with `after`. */
export function replayRescue(before: string, moves: readonly Move[], after: string): Replay {
  const start = deserializeState(before);
  const frames: ReplayFrame[] = [];
  let state = start;
  let ok = moves.length > 0 && moves.length <= HELP_MOVES;
  for (const move of moves) {
    const r = helpMove(state, move);
    if (!r.counted) { ok = false; break; }
    frames.push({ move, state: r.state, steps: r.steps, tally: r.tally });
    state = r.state;
  }
  if (ok && serializeState(state) === after) return { start, frames, final: state, faithful: true };
  return { start, frames: [], final: deserializeState(after), faithful: false };
}

const SPECIAL_NAME: Record<string, string> = { 'wave-h': 'a Wave', 'wave-v': 'a Wave', whirlpool: 'a Whirlpool', moonstone: 'a Moonstone' };

/** "Sam swapped two tiles in row 3 and cleared 5 glass, making a Wave." */
export function moveCaption(name: string, move: Move, steps: readonly Step[], cols = 7): string {
  const rowA = Math.floor(move.a / cols) + 1;
  const rowB = Math.floor(move.b / cols) + 1;
  const where = rowA === rowB ? `in row ${rowA}` : `between rows ${Math.min(rowA, rowB)} and ${Math.max(rowA, rowB)}`;
  let cleared = 0;
  const made: string[] = [];
  let stirred = false;
  let current = false;
  for (const s of steps) {
    if (s.t === 'clear') cleared += s.cells.length;
    else if (s.t === 'special') { const n = SPECIAL_NAME[s.special]; if (n && !made.includes(n)) made.push(n); }
    else if (s.t === 'reshuffle') stirred = true;
    else if (s.t === 'current') current = true;
  }
  let text = `${name} swapped two tiles ${where}`;
  if (cleared > 0) text += ` and cleared ${cleared} glass`;
  if (made.length) text += `, making ${made.join(' and ')}`;
  text += '.';
  if (current) text += ' The current slid along.';
  if (stirred) text += ' The tide stirred the glass.';
  return text;
}
