// What finishing a game means: its history row, its place in the shared totals and what play-kit is told.
// Pure, so both phones arrive at the same row and the same totals.
import type { BatchOp, Json } from '@/core/sdk';
import type { FinishInput } from '@/kits/party-play-kit';
import { CLIMB_BEST_MIN, CLIMB_FEED_MIN, CLIMB_FULL_QUESTIONS, DAILY_N, DUEL_FULL_ROUNDS, MODULE_ID } from '../config';
import { answeredCount, starsFor } from './climb';
import type { ClimbState, DailySummary, DuelSummary, HistoryDoc, MemberId, SeatOrDraw, Tallies } from './types';

export const COLL = {
  views: `${MODULE_ID}.views`,
  history: `${MODULE_ID}.history`,
  tallies: `${MODULE_ID}.tallies`,
  counted: `${MODULE_ID}.counted`,
  solo: `${MODULE_ID}.solo`,
  answers: `${MODULE_ID}.answers`,
} as const;
export const TALLY_ID = 'raft';

export const NO_TALLIES: Tallies = {
  dailies: 0, dailyKnown: 0, duels: 0, duelLevel: 0, duelWins: {}, climbs: 0, climbBest: 0, climbStars: 0, summits: 0,
};
export const talliesOf = (stored: Partial<Tallies> | undefined): Tallies =>
  ({ ...NO_TALLIES, ...stored, duelWins: { ...stored?.duelWins } });

/** Everything but the moment it was written and the height to beat, which only the finishing phone knows. */
export type HistoryRow = Omit<HistoryDoc, 'at'>;
export interface FinishPlan {
  id: string;
  row: HistoryRow;
  /** `prevBest` is the Climb height before this game; other games ignore it. */
  input(prevBest: number): FinishInput<DailySummary | DuelSummary>;
}

export const winnerId = (seats: readonly [MemberId, MemberId], winner: SeatOrDraw): MemberId | 'draw' =>
  (winner === 'draw' ? 'draw' : seats[winner]);

export function planDaily(id: string, day: string, summary: DailySummary): FinishPlan {
  return {
    id,
    row: { seats: summary.seats, path: `/s/${id}`, mode: 'daily', daily: { day, known: summary.known, each: summary.each } },
    input: () => ({
      tier: 'standard', outcome: { kind: 'shared' }, summary, participants: [...summary.seats], mode: 'daily',
      stats: { plays: 1, dailies: 1 },
      ...(summary.known === DAILY_N ? { feed: { text: "knew all six of today's Daily Six between you" } } : {}),
    }),
  };
}

export function planDuel(id: string, summary: DuelSummary): FinishPlan {
  const scored = summary.rows.filter((row) => !row.void).length;
  const { seats, scores, winner, decidedBy } = summary;
  return {
    id,
    row: {
      seats, path: summary.live ? `/r/${id}` : `/s/${id}`, mode: 'duel', ...(summary.live ? { live: true as const } : {}),
      duel: { scores, winner, decidedBy },
    },
    input: () => ({
      tier: scored >= DUEL_FULL_ROUNDS ? 'standard' : 'quick',
      outcome: { kind: 'versus', winner: winnerId(seats, winner) },
      summary, participants: [...seats], mode: 'duel', stats: { plays: 1, duels: 1 },
      ...(decidedBy === 'tiebreak' ? { feed: { text: 'settled a Duel on the tide-breaker' } } : {}),
    }),
  };
}

export function planClimb(id: string, seats: [MemberId, MemberId], state: ClimbState, short: boolean): FinishPlan {
  const { steps } = state.cfg;
  const { best } = state;
  const stars = starsFor(state.cfg, best);
  const newBest = (prevBest: number): boolean => !short && best > prevBest && best >= CLIMB_BEST_MIN;
  const feed = (prevBest: number): string | undefined => {
    if (short) return undefined;
    if (state.end === 'summit') return 'climbed all twelve steps in Trivia Tides';
    return newBest(prevBest) && best >= CLIMB_FEED_MIN ? `set a new best on the Climb: step ${best}` : undefined;
  };
  return {
    id,
    row: {
      seats, path: short ? `/r/${id}` : `/climb/m/${id}`, mode: 'climb', ...(short ? { short: true as const } : {}),
      climb: { best, steps, stars, end: state.end ?? 'called', prevBest: 0 },
    },
    input: (prevBest) => {
      const text = feed(prevBest);
      return {
        tier: short || answeredCount(state) < CLIMB_FULL_QUESTIONS ? 'quick' : 'standard',
        outcome: { kind: 'coop', stars, ...(short ? {} : { best: newBest(prevBest) }) },
        participants: [...seats], mode: 'climb', stats: { plays: 1, climbs: 1 },
        ...(short ? {} : { bests: { climbBest: best } }),
        ...(text ? { feed: { text } } : {}),
        summaryLine: `Reached step ${best} of ${steps} in Trivia Tides`,
      };
    },
  };
}

/** A daily only I ever played: closed for me alone, in no shared record. */
export const soloDailyInput = (me: MemberId): FinishInput<DailySummary> =>
  ({ tier: 'quick', outcome: { kind: 'shared' }, participants: [me], mode: 'daily', stats: { plays: 1 }, feed: null });

/** The guarded batch: the first write fails when the other phone has already counted this game. */
export function countOps(gameId: string, row: HistoryRow, by: MemberId, at: number, climbBest: number): BatchOp[] {
  const inc = (field: string, amount: number): BatchOp => ({ op: 'inc', coll: COLL.tallies, id: TALLY_ID, field, by: amount });
  const data: HistoryDoc = { ...row, at, ...(row.climb ? { climb: { ...row.climb, prevBest: climbBest } } : {}) };
  const ops: BatchOp[] = [
    { op: 'set', coll: COLL.counted, id: gameId, data: { at, by }, opts: { ifRev: 0 } },
    { op: 'set', coll: COLL.history, id: gameId, data: data as unknown as Json },
  ];
  if (row.daily) {
    ops.push(inc('dailies', 1));
    if (row.daily.known) ops.push(inc('dailyKnown', row.daily.known));
  }
  if (row.duel) {
    const { winner } = row.duel;
    ops.push(inc('duels', 1), inc(winner === 'draw' ? 'duelLevel' : `duelWins.${row.seats[winner]}`, 1));
  }
  if (row.climb && !row.short) {
    ops.push(inc('climbs', 1));
    if (row.climb.stars) ops.push(inc('climbStars', row.climb.stars));
    if (row.climb.end === 'summit') ops.push(inc('summits', 1));
    ops.push({ op: 'merge', coll: COLL.tallies, id: TALLY_ID, patch: { climbBest: Math.max(climbBest, row.climb.best) } });
  }
  return ops;
}
