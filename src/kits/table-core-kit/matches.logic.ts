// Lists of matches as pure functions: index rows to summaries, their order, and what housekeeping may delete.
import { matchesColl, turnsColl } from './machine';
import type { IndexDoc, MatchSummary, MemberId, ModuleId, ServerTime } from './types';

const DAY_MS = 86_400_000;
export const QUIET_AFTER_MS = 14 * DAY_MS;
export const KEEP_FINISHED_MS = 60 * DAY_MS;
export const TIDY_MAX = 40;

export function isIndexDoc(x: unknown): x is IndexDoc {
  const d = x as Partial<IndexDoc> | null;
  return (
    typeof d === 'object' && d !== null && typeof d.game === 'string' && Array.isArray(d.players) && Array.isArray(d.awaiting) &&
    typeof d.status === 'string' && typeof d.startedAt === 'number' && typeof d.movedAt === 'number'
  );
}

export function summarize(matchId: string, d: IndexDoc, me: MemberId, now: ServerTime): MatchSummary {
  return {
    matchId, game: d.game, mode: d.mode, status: d.status === 'abandoned' ? 'called-off' : d.status,
    ...(d.shelvedBy ? { shelvedBy: d.shelvedBy } : {}),
    myTurn: d.awaiting.includes(me), awaiting: d.awaiting,
    ...(d.scores ? { scores: d.scores } : {}),
    ...(d.outcome ? { outcome: d.outcome } : {}),
    ...(d.rulesName ? { rulesName: d.rulesName } : {}),
    ...(d.presetId ? { presetId: d.presetId } : {}),
    ...(d.stake ? { stake: d.stake } : {}),
    ...(d.seriesId ? { seriesId: d.seriesId } : {}),
    tags: d.tags ?? {}, startedAt: d.startedAt, movedAt: d.movedAt,
    ...(d.finishedAt !== undefined ? { finishedAt: d.finishedAt } : {}),
    quiet: d.status === 'active' && !d.shelvedBy && now - Math.max(d.movedAt, d.keptAt ?? 0) > QUIET_AFTER_MS,
    commitNo: d.commitNo ?? 0,
    ...(d.ask ? { ask: d.ask } : {}),
    ...(d.botLevel ? { botLevel: d.botLevel } : {}),
  };
}

const rank = (m: MatchSummary): number => (m.status !== 'active' ? 3 : m.shelvedBy ? 2 : m.myTurn ? 0 : 1);

/** My turn first, then the other open matches, then the shelf, then finished ones; newest first in each group. */
export function compareSummaries(a: MatchSummary, b: MatchSummary): number {
  const when = (m: MatchSummary): number => (m.status === 'active' ? m.movedAt : (m.finishedAt ?? m.movedAt));
  return rank(a) - rank(b) || when(b) - when(a) || (a.matchId < b.matchId ? 1 : -1);
}

/** Finished or called-off for more than 60 days. Active and shelved matches never are, whatever their age. */
export const isStaleIndex = (d: IndexDoc, now: ServerTime): boolean =>
  d.status !== 'active' && now - (d.finishedAt ?? d.movedAt) > KEEP_FINISHED_MS;

export interface TidyRow {
  matchId: string;
  data: IndexDoc;
  /** Ids of the match's turn documents, any order. */
  turnIds: string[];
  /** The match document is known to be gone. */
  missing?: boolean;
}

/** What is old, and rows whose match is gone (whatever their status). At most 40 deletions. A long match may take several runs: its turns go first, newest first, the match last. */
export function tidyPlan(rows: readonly TidyRow[], now: ServerTime): { coll: string; id: string }[] {
  const out: { coll: string; id: string }[] = [];
  const game = (id: ModuleId): { matches: string; turns: string } => ({ matches: matchesColl(id), turns: turnsColl(id) });
  for (const row of rows) {
    if (!row.missing && !isStaleIndex(row.data, now)) continue;
    const coll = game(row.data.game);
    const turns = [...row.turnIds].sort().reverse();
    const room = TIDY_MAX - out.length;
    for (const id of turns.slice(0, room)) out.push({ coll: coll.turns, id });
    if (turns.length + 2 > room) break;
    if (!row.missing) out.push({ coll: coll.matches, id: row.matchId });
    out.push({ coll: 'table-core-kit.index', id: row.matchId });
  }
  return out;
}
