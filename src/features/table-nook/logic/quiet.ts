// "Still fancy this one?" (spec 4.4): at most one card, one answer per quiet spell, one question a day. Pure.
import type { MemberId } from '@/kits/table-core-kit';
import { DAY_MS, QUIET_DAYS, QUIET_TIDY_MAX } from '../config';
import type { MatchRow } from './matches';

export interface QuietAnswer {
  /** The commit number the match was resting on: a new move starts a new spell. */
  n: number;
  choice: 'keep' | 'shelve' | 'draw';
  at: number;
}

export type QuietCard =
  | { kind: 'ask'; row: MatchRow; partnerKeeps: boolean }
  | { kind: 'draw-offered'; row: MatchRow };

export interface QuietInput {
  rows: readonly MatchRow[];
  me: MemberId;
  now: number;
  /** Local day key. */
  today: string;
  /** The member's setting. */
  enabled: boolean;
  mine: { quiet: Record<string, QuietAnswer>; quietDay?: string };
  theirs: { quiet: Record<string, QuietAnswer> } | null;
}

const oldestFirst = (a: MatchRow, b: MatchRow): number =>
  a.lastCommitAt - b.lastCommitAt || (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0);

export function quietCard({ rows, me, now, today, enabled, mine, theirs }: QuietInput): QuietCard | null {
  if (!enabled) return null;
  const resting = rows
    .filter((r) => r.status === 'active' && now - r.lastCommitAt >= QUIET_DAYS * DAY_MS)
    .sort(oldestFirst);

  // An answer, not a new question: neither the daily limit nor an earlier answer of mine holds it back.
  const offered = resting.find((r) => r.ask?.kind === 'draw' && r.ask.by !== me);
  if (offered) return { kind: 'draw-offered', row: offered };

  if (mine.quietDay === today) return null;
  const row = resting.find((r) => r.quiet && mine.quiet[r.matchId]?.n !== r.commitNo);
  if (!row) return null;
  const other = theirs?.quiet[row.matchId];
  return { kind: 'ask', row, partnerKeeps: other?.n === row.commitNo && other.choice === 'keep' };
}

/** Ids of answers whose match is no longer being played, a few at a time. */
export function staleAnswers(quiet: Record<string, QuietAnswer>, rows: readonly MatchRow[]): string[] {
  const open = new Set(rows.filter((r) => r.status !== 'over').map((r) => r.matchId));
  return Object.keys(quiet).filter((id) => !open.has(id)).slice(0, QUIET_TIDY_MAX);
}
