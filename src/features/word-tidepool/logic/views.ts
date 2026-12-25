// What a player sees, worked out from documents alone (spec 3.1, 3.3 and 5.5).
import { BANK_AFTER_MS, DIVE_MS, HISTORY_ROWS } from '../config';
import { coopScore, diveLeft, spentOf, starsFor } from './coop';
import { standingOf } from './score';
import type { BoardNo, DipDoc, FoundDoc, MemberId, PoolDoc, RunDoc, SetDoc, Stars } from './types';

export const roundIdOf = (setId: string, n: number): string => `${setId}.${n}`;
export const runIdOf = (roundId: string, member: MemberId): string => `${roundId}.${member}`;

export interface Row<T> {
  id: string;
  data: T;
}

export type RowState = 'locked' | 'ready' | 'playing' | 'sealed' | 'revealed';
export interface BoardRow {
  n: BoardNo;
  state: RowState;
  /** The partner has played it, I have not. */
  ghost: boolean;
  /** The set was settled before this board. */
  bonus: boolean;
  /** Mine ran out of time without being sealed. */
  overdue: boolean;
}

export const playedAt = (set: SetDoc, member: MemberId | null, n: number): number | null => (member ? (set.played?.[member]?.[String(n)] ?? null) : null);

export function boardRowState(
  set: SetDoc, n: BoardNo, ctx: { me: MemberId; partner: MemberId | null; run?: RunDoc; at: number },
): BoardRow {
  const mine = playedAt(set, ctx.me, n) !== null || ctx.run?.submittedAt !== undefined;
  const theirs = playedAt(set, ctx.partner, n) !== null;
  const decided = ctx.partner ? standingOf(set, [ctx.me, ctx.partner]).decidedAfter : null;
  const row: BoardRow = { n, state: 'ready', ghost: !mine && theirs, bonus: decided !== null && n > decided, overdue: false };
  if (mine) row.state = theirs ? 'revealed' : 'sealed';
  else if (ctx.run) {
    row.state = 'playing';
    row.overdue = ctx.at >= ctx.run.endsAt;
  } else if (n > 1 && playedAt(set, ctx.me, n - 1) === null) row.state = 'locked';
  return row;
}

export const boardNumbers = (set: Pick<SetDoc, 'length'>): BoardNo[] => ([1, 2, 3] as BoardNo[]).slice(0, set.length);

/** My next board to play, or null when I have played them all. */
export function nextBoard(set: SetDoc, me: MemberId): BoardNo | null {
  return boardNumbers(set).find((n) => playedAt(set, me, n) === null) ?? null;
}

/** Boards of mine that have waited for the partner for at least 72 hours. */
export function bankable(set: SetDoc, me: MemberId, partner: MemberId | null, at: number): BoardNo[] {
  if (set.status !== 'open') return [];
  return boardNumbers(set).filter((n) => {
    const mine = playedAt(set, me, n);
    return mine !== null && playedAt(set, partner, n) === null && at - mine >= BANK_AFTER_MS;
  });
}

export type LobbyCard =
  | { kind: 'playing'; set: Row<SetDoc>; n: BoardNo; at: number }
  | { kind: 'reveal'; set: Row<SetDoc>; n: BoardNo; at: number }
  | { kind: 'ghost'; set: Row<SetDoc>; n: BoardNo; at: number }
  | { kind: 'coop'; pool: Row<PoolDoc>; stars: Stars; leftMs: number | null; done: boolean; at: number }
  | { kind: 'fresh'; set: Row<SetDoc>; n: BoardNo; at: number }
  | { kind: 'sealed'; set: Row<SetDoc>; n: BoardNo; next: BoardNo | null; at: number };

export interface LobbyInput {
  me: MemberId;
  partner: MemberId | null;
  sets: readonly Row<SetDoc>[];
  runs: ReadonlyMap<string, RunDoc>;
  pool: { row: Row<PoolDoc>; found: readonly FoundDoc[]; dip?: DipDoc } | null;
  at: number;
}

/** At most one card per set, the most useful thing to do with it; most urgent kind first, then oldest first. */
export function lobbyCards({ me, partner, sets, runs, pool, at }: LobbyInput): { forYou: LobbyCard[]; sealed: LobbyCard[] } {
  const forYou: LobbyCard[] = [];
  const sealed: LobbyCard[] = [];
  if (!partner) return { forYou, sealed };
  for (const set of sets) {
    if (set.data.status === 'banked') continue;
    const rows = boardNumbers(set.data).map((n) => boardRowState(set.data, n, { me, partner, run: runs.get(runIdOf(roundIdOf(set.id, n), me)), at }));
    const unseen = rows.find((r) => r.state === 'revealed' && runs.get(runIdOf(roundIdOf(set.id, r.n), me)) !== undefined && runs.get(runIdOf(roundIdOf(set.id, r.n), me))?.seenAt === undefined);
    const playing = rows.find((r) => r.state === 'playing');
    const ghost = rows.find((r) => r.state === 'ready' && r.ghost);
    const next = rows.find((r) => r.state === 'ready');
    const wait = rows.find((r) => r.state === 'sealed');
    if (playing) forYou.push({ kind: 'playing', set, n: playing.n, at: set.data.createdAt });
    else if (unseen) forYou.push({ kind: 'reveal', set, n: unseen.n, at: set.data.createdAt });
    else if (ghost) forYou.push({ kind: 'ghost', set, n: ghost.n, at: set.data.createdAt });
    else if (wait) sealed.push({ kind: 'sealed', set, n: wait.n, next: next && set.data.status === 'open' ? next.n : null, at: set.data.createdAt });
    else if (next && set.data.status === 'open') forYou.push({ kind: 'fresh', set, n: next.n, at: set.data.createdAt });
  }
  if (pool && pool.row.data.status === 'open') {
    const score = coopScore(pool.found);
    forYou.push({
      kind: 'coop', pool: pool.row, stars: starsFor(score, pool.row.data.max), done: pool.dip?.done === true,
      leftMs: pool.dip?.calm ? null : diveLeft(spentOf(pool.dip?.spentMs)), at: pool.row.data.createdAt,
    });
  }
  const order: LobbyCard['kind'][] = ['playing', 'reveal', 'ghost', 'coop', 'fresh', 'sealed'];
  forYou.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.at - b.at);
  sealed.sort((a, b) => a.at - b.at);
  return { forYou, sealed };
}

export type HistoryItem = { kind: 'set'; at: number; row: Row<SetDoc> } | { kind: 'pool'; at: number; row: Row<PoolDoc> };

export function historyOf(sets: readonly Row<SetDoc>[], pools: readonly Row<PoolDoc>[], max = HISTORY_ROWS): HistoryItem[] {
  const items: HistoryItem[] = [
    ...sets.filter((s) => s.data.result || s.data.status === 'banked').map((row): HistoryItem => ({ kind: 'set', at: row.data.result?.at ?? row.data.createdAt, row })),
    ...pools.filter((p) => p.data.status === 'closed').map((row): HistoryItem => ({ kind: 'pool', at: row.data.closedAt ?? row.data.createdAt, row })),
  ];
  return items.sort((a, b) => b.at - a.at).slice(0, max);
}

/** Finished sets whose run documents may go: everything beyond the newest `keep`. */
export function staleSets(sets: readonly Row<SetDoc>[], keep: number): string[] {
  return historyOf(sets, [], Infinity).slice(keep).map((h) => h.row.id);
}

export const openSets = (sets: readonly Row<SetDoc>[]): number => sets.filter((s) => s.data.status === 'open').length;
export const dipIsOver = (dip: DipDoc | undefined): boolean => dip !== undefined && (dip.done || (!dip.calm && dip.spentMs >= DIVE_MS));
