// The hub's own view of a match (spec 4.3): one flat row, three buckets. Pure.
import type { MatchSummary, MemberId, ModuleId } from '@/kits/table-core-kit';

export type RowStatus = 'active' | 'shelved' | 'over';

export interface MatchRow {
  matchId: string;
  game: ModuleId;
  mode: 'partner' | 'team';
  status: RowStatus;
  /** Who can act now; [] when over. Two members: both may act. */
  waitingOn: MemberId[];
  commitNo: number;
  startedAt: number;
  lastCommitAt: number;
  summary: string;
  rulesName?: string;
  presetId?: string;
  stake?: string;
  seriesId?: string;
  tags: Record<string, string>;
  /** Core's own flag: 14 days without a move, and nobody kept or brought it back meanwhile. */
  quiet: boolean;
  ask?: { kind: 'takeback' | 'draw'; by: MemberId };
}

export type Bucket = 'mine' | 'theirs' | 'shelf';

const summaryOf = (m: MatchSummary): string =>
  m.scores ? `${m.scores[0]} – ${m.scores[1]}` : m.commitNo > 0 ? `Move ${m.commitNo}` : 'Just started';

export function toRow(m: MatchSummary): MatchRow {
  const status: RowStatus = m.status !== 'active' ? 'over' : m.shelvedBy ? 'shelved' : 'active';
  return {
    matchId: m.matchId, game: m.game, mode: m.mode, status, waitingOn: status === 'over' ? [] : m.awaiting,
    commitNo: m.commitNo, startedAt: m.startedAt, lastCommitAt: m.movedAt, summary: summaryOf(m),
    ...(m.rulesName ? { rulesName: m.rulesName } : {}),
    ...(m.presetId ? { presetId: m.presetId } : {}),
    ...(m.stake ? { stake: m.stake } : {}),
    ...(m.seriesId ? { seriesId: m.seriesId } : {}),
    tags: m.tags, quiet: m.quiet,
    ...(m.ask && status !== 'over' ? { ask: m.ask } : {}),
  };
}

/** Every match of a game on the shelf, as rows. */
export const toRows = (matches: readonly MatchSummary[], installed: ReadonlySet<string>): MatchRow[] =>
  matches.filter((m) => installed.has(m.game)).map(toRow);

export const asksMe = (row: MatchRow, me: MemberId): boolean => row.ask !== undefined && row.ask.by !== me;

export function bucketOf(row: MatchRow, me: MemberId): Bucket | null {
  if (row.status === 'over') return null;
  if (row.status === 'shelved') return 'shelf';
  return row.waitingOn.includes(me) || asksMe(row, me) ? 'mine' : 'theirs';
}

const newestFirst = (a: MatchRow, b: MatchRow): number =>
  b.lastCommitAt - a.lastCommitAt || (a.matchId < b.matchId ? 1 : a.matchId > b.matchId ? -1 : 0);

export function bucketMatches(rows: readonly MatchRow[], me: MemberId): Record<Bucket, MatchRow[]> {
  const out: Record<Bucket, MatchRow[]> = { mine: [], theirs: [], shelf: [] };
  for (const row of rows) {
    const bucket = bucketOf(row, me);
    if (bucket) out[bucket].push(row);
  }
  for (const list of Object.values(out)) list.sort(newestFirst);
  return out;
}

export const waitingCount = (rows: readonly MatchRow[], me: MemberId): number =>
  rows.reduce((n, row) => n + (bucketOf(row, me) === 'mine' ? 1 : 0), 0);

export function waitingByGame(rows: readonly MatchRow[], me: MemberId): Record<ModuleId, number> {
  const out: Record<ModuleId, number> = {};
  for (const row of rows) if (bucketOf(row, me) === 'mine') out[row.game] = (out[row.game] ?? 0) + 1;
  return out;
}
