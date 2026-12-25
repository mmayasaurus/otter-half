// Kelp Tug, rivalry and outcome counters (spec 4.8). Pure: builds the increments, the callers put them in a batch
// that also carries a compare-and-set or a must-not-exist write, so the rope moves exactly once.
import type { ArcadeGameId, KelpTugWeek, MemberId, Rivalry } from '../types';

export const PULL_MAX = 7;
export const TOGETHER_GOAL = 7;
/** Shared counter documents end in this instead of a member id. */
export const RAFT = 'raft';

export interface WeekDoc { knots?: number; together?: number; }
export interface RivalryDoc { wins?: number; ties?: number; coop?: number; }
type Read<T> = (id: string) => T | undefined;

const count = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

interface Tally { mine: number; theirs: number; together: number; }

function tally(read: Read<WeekDoc>, week: string, me: MemberId, partner: MemberId | undefined): Tally {
  return {
    mine: count(read(`${week}.${me}`)?.knots),
    theirs: partner ? count(read(`${week}.${partner}`)?.knots) : 0,
    together: count(read(`${week}.${RAFT}`)?.together),
  };
}

export function weekView(
  read: Read<WeekDoc>, week: string, lastWeek: string, me: MemberId, partner: MemberId | undefined,
): KelpTugWeek {
  const now = tally(read, week, me, partner);
  const last = tally(read, lastWeek, me, partner);
  let captain: MemberId | 'tie' | undefined;
  if (last.mine > last.theirs) captain = me;
  else if (last.theirs > last.mine) captain = partner;
  else if (last.mine + last.together > 0) captain = 'tie';
  return {
    week,
    myKnots: now.mine, partnerKnots: now.theirs, together: now.together,
    pull: Math.max(-PULL_MAX, Math.min(PULL_MAX, now.mine - now.theirs)),
    togetherGoal: TOGETHER_GOAL, togetherFull: now.together >= TOGETHER_GOAL,
    captainLastWeek: captain,
  };
}

export function rivalryView(
  read: Read<RivalryDoc>, gameId: ArcadeGameId, me: MemberId, partner: MemberId | undefined,
): Rivalry {
  const raft = read(`${gameId}.${RAFT}`);
  return {
    myWins: count(read(`${gameId}.${me}`)?.wins),
    partnerWins: partner ? count(read(`${gameId}.${partner}`)?.wins) : 0,
    ties: count(raft?.ties),
    coopWins: count(raft?.coop),
  };
}

export interface CounterInc { table: 'weeks' | 'rivalry'; id: string; field: 'knots' | 'together' | 'wins' | 'ties' | 'coop'; }

/** The two increments of one finished contest. A versus result without a winner counts as a dead heat. */
export function outcomeIncs(
  o: { gameId: ArcadeGameId; kind: 'versus' | 'coop'; winner?: MemberId | 'tie' }, week: string,
): CounterInc[] {
  if (o.kind === 'coop') {
    return [
      { table: 'rivalry', id: `${o.gameId}.${RAFT}`, field: 'coop' },
      { table: 'weeks', id: `${week}.${RAFT}`, field: 'together' },
    ];
  }
  if (!o.winner || o.winner === 'tie') {
    return [
      { table: 'rivalry', id: `${o.gameId}.${RAFT}`, field: 'ties' },
      { table: 'weeks', id: `${week}.${RAFT}`, field: 'together' },
    ];
  }
  return [
    { table: 'rivalry', id: `${o.gameId}.${o.winner}`, field: 'wins' },
    { table: 'weeks', id: `${week}.${o.winner}`, field: 'knots' },
  ];
}

/** A day both dipped adds one together point and never touches rivalry. */
export function dailyInc(week: string): CounterInc {
  return { table: 'weeks', id: `${week}.${RAFT}`, field: 'together' };
}
