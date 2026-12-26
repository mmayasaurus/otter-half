// What a player sees, worked out from documents alone (spec 3.1, 3.3 and 5.6).
import { BANK_AFTER_MS, HISTORY_ROWS } from '../config';
import type { MemberId, RoundDoc, Row, RunDoc, SoloRunDoc } from './types';

export const runIdOf = (roundId: string, member: MemberId): string => `${roundId}.${member}`;
export const rackKey = (roundId: string): string => `r.${roundId}`;
export const knotsKey = (roundId: string): string => `u.${roundId}`;

export const playPath = (roundId: string, round: Pick<RoundDoc, 'kind'>): string => `/${round.kind === 'untangle' ? 'u' : 'r'}/${roundId}`;
export const resultPath = (roundId: string, round: Pick<RoundDoc, 'kind'>): string => `${playPath(roundId, round)}/result`;

export const playedAt = (round: Pick<RoundDoc, 'played'>, member: MemberId | null): number | null => (member ? (round.played?.[member] ?? null) : null);

export type RowState = 'fresh' | 'ghost-waiting' | 'playing' | 'sealed' | 'reveal-ready' | 'revealed' | 'banked';

export function roundRowState(round: RoundDoc, ctx: { me: MemberId; partner: MemberId | null; run?: RunDoc }): RowState {
  const mine = playedAt(round, ctx.me) !== null || ctx.run?.submittedAt !== undefined;
  const theirs = playedAt(round, ctx.partner) !== null;
  // A banked round that got its second half after all is revealed like any other.
  // Without a run document it is old enough to have been tidied away.
  if (mine && theirs) return ctx.run && ctx.run.seenAt === undefined && ctx.run.reported !== true ? 'reveal-ready' : 'revealed';
  if (round.status === 'banked' && !(ctx.run && !mine)) return 'banked';
  if (mine) return 'sealed';
  if (ctx.run) return 'playing';
  return theirs ? 'ghost-waiting' : 'fresh';
}

/** Mine has waited three days for the other half. */
export function isBankable(round: RoundDoc, me: MemberId, partner: MemberId | null, at: number): boolean {
  const mine = playedAt(round, me);
  return round.status === 'open' && mine !== null && playedAt(round, partner) === null && at - mine >= BANK_AFTER_MS;
}

export interface LobbyCard {
  kind: 'playing' | 'ghost' | 'reveal' | 'untangle' | 'fresh';
  row: Row<RoundDoc>;
  /** What the partner wrote with it. */
  tease: string | null;
}

export interface LobbyInput {
  me: MemberId;
  partner: MemberId | null;
  rounds: readonly Row<RoundDoc>[];
  runs: ReadonlyMap<string, RunDoc>;
}

const ORDER: readonly LobbyCard['kind'][] = ['playing', 'ghost', 'reveal', 'untangle', 'fresh'];

/** Most urgent kind first; within a kind a challenge goes before a plain ghost, then the oldest first. */
export function lobbyCards({ me, partner, rounds, runs }: LobbyInput): { forYou: LobbyCard[]; sealed: Row<RoundDoc>[] } {
  const forYou: LobbyCard[] = [];
  const sealed: Row<RoundDoc>[] = [];
  for (const row of rounds) {
    const state = roundRowState(row.data, { me, partner, run: runs.get(runIdOf(row.id, me)) });
    const tease = row.data.challenge && row.data.challenge.by !== me ? row.data.challenge.tease : null;
    if (state === 'sealed') sealed.push(row);
    else if (state === 'playing') forYou.push({ kind: 'playing', row, tease: null });
    else if (state === 'reveal-ready') forYou.push({ kind: 'reveal', row, tease: null });
    else if (state === 'ghost-waiting') forYou.push({ kind: row.data.kind === 'untangle' ? 'untangle' : 'ghost', row, tease });
    else if (state === 'fresh') forYou.push({ kind: 'fresh', row, tease: null });
  }
  forYou.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || Number(b.tease !== null) - Number(a.tease !== null) || a.row.data.createdAt - b.row.data.createdAt);
  sealed.sort((a, b) => a.data.createdAt - b.data.createdAt);
  return { forYou, sealed };
}

/** Rounds that still wait for somebody: they count against the limit. */
export const openRounds = (rounds: readonly Row<RoundDoc>[], pair: readonly MemberId[]): number =>
  rounds.filter((r) => r.data.status === 'open' && pair.some((id) => playedAt(r.data, id) === null)).length;

export type HistoryItem = { kind: 'round'; at: number; row: Row<RoundDoc> } | { kind: 'solo'; at: number; row: Row<SoloRunDoc> };

const finishedAt = (r: RoundDoc): number => Math.max(r.createdAt, ...Object.values(r.played ?? {}));

export function historyOf(rounds: readonly Row<RoundDoc>[], solo: readonly Row<SoloRunDoc>[], max: number = HISTORY_ROWS): HistoryItem[] {
  return [
    ...rounds.filter((r) => r.data.status !== 'open').map((row): HistoryItem => ({ kind: 'round', at: finishedAt(row.data), row })),
    ...solo.map((row): HistoryItem => ({ kind: 'solo', at: row.data.at, row })),
  ].sort((a, b) => b.at - a.at).slice(0, max);
}

/** Finished rounds whose run documents may go: everything beyond the newest `keep`. */
export const staleRounds = (rounds: readonly Row<RoundDoc>[], keep: number): string[] => historyOf(rounds, [], Infinity).slice(keep).map((h) => h.row.id);
/** Solo summaries of one member beyond the newest `keep`. */
export const staleSolo = (solo: readonly Row<SoloRunDoc>[], by: MemberId, keep: number): string[] =>
  solo.filter((r) => r.data.by === by).sort((a, b) => b.data.at - a.data.at).slice(keep).map((r) => r.id);

/** Racks that both of us hauled in whole. */
export const sharedCatches = (rounds: readonly Row<RoundDoc>[]): number =>
  rounds.filter((r) => r.data.summary && 'caught' in r.data.summary && Object.values(r.data.summary.caught).filter(Boolean).length === 2).length;
