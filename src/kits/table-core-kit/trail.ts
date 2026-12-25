// The positions of a match, rebuilt from its move list. Used by history(), stateAt(), Fair Shake and solo undo.
import { canonicalJson, maskEvents, maskFor } from './seal';
import { decodeMove } from './testing';
import type { AnyTableGame } from './machine';
import type { HeadStart, MemberId, ReactionId, Seat, ServerTime, TableEvent, TurnRecord } from './types';

export interface TrailMove {
  n: number;
  seat: Seat;
  by: MemberId | 'tide';
  code: string;
  at: ServerTime;
  auto?: boolean;
  note?: string;
  reactions?: Record<MemberId, ReactionId>;
}

export interface TrailStep {
  info: TrailMove;
  move: unknown;
  before: unknown;
  state: unknown;
  events: TableEvent[];
}

export interface Trail {
  start: unknown;
  steps: TrailStep[];
  /** Commit number of the first move the rules refused, if any. */
  firstBad?: number;
}

export interface TrailSource {
  rules: unknown;
  seed: string;
  firstSeat: Seat;
  headStart?: HeadStart;
}

/** Replays a move list. A move the rules refuse stops the replay and is reported, never thrown. */
export function buildTrail(game: AnyTableGame, src: TrailSource, moves: readonly TrailMove[], known?: Trail): Trail {
  const start =
    known?.start ??
    game.setup(src.rules, { seed: src.seed, n: 0 }, src.headStart ? { firstSeat: src.firstSeat, headStart: src.headStart } : { firstSeat: src.firstSeat });
  const steps: TrailStep[] = [];
  let state: unknown = start;
  let reusing = known !== undefined && known.firstBad === undefined;
  for (let i = 0; i < moves.length; i++) {
    const info = moves[i]!;
    const old = reusing ? known!.steps[i] : undefined;
    if (old && old.info.n === info.n && old.info.seat === info.seat && old.info.code === info.code) {
      steps.push(old.info === info ? old : { ...old, info });
      state = old.state;
      continue;
    }
    reusing = false;
    try {
      const move = decodeMove(game, info.code);
      const applied = game.apply(state, move, info.seat);
      steps.push({ info, move, before: state, state: applied.state, events: applied.events });
      state = applied.state;
    } catch (err) {
      console.error(`[table] ${game.id}: move ${info.n} does not replay`, err);
      return { start, steps, firstBad: info.n };
    }
  }
  return { start, steps };
}

/** The position after the latest commit at or before `n`. */
export function trailStateAt(trail: Trail, n: number): unknown {
  let state = trail.start;
  for (const step of trail.steps) {
    if (step.info.n > n) break;
    state = step.state;
  }
  return state;
}

export const trailEnd = (trail: Trail): unknown => (trail.steps.length ? trail.steps[trail.steps.length - 1]!.state : trail.start);

/**
 * The move list as `viewer` may see it. In a hidden game that is still running, the other side's raw moves are
 * replaced by null: a move can name a hidden card. Their events are masked as usual.
 */
export function trailRecords(game: AnyTableGame, trail: Trail, viewer: Seat | null, over: boolean): TurnRecord<any, any>[] {
  const conceal = viewer !== null && !over && game.viewFor !== undefined;
  return trail.steps.map(({ info, move, events }) => ({
    n: info.n, seat: info.seat, by: info.by, at: info.at,
    move: conceal && info.seat !== viewer ? null : move,
    events: viewer === null ? events : maskEvents(game, events, viewer),
    ...(info.auto ? { auto: true } : {}),
    ...(info.note ? { note: info.note } : {}),
    ...(info.reactions && Object.keys(info.reactions).length ? { reactions: info.reactions } : {}),
  }));
}

export const viewOf = (game: AnyTableGame, state: unknown, viewer: Seat): any => maskFor(game as any, state, viewer);

/** Same position, whatever order the keys were written in. */
export const samePosition = (a: unknown, b: unknown): boolean => canonicalJson(a) === canonicalJson(b);
