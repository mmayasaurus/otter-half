// The three travelling trophies (spec 4.8): each a never-ending chain of best-of-three across the games of a family.
// Nothing is stored; the state is a fold over the results. Pure. The screens for it come later (SHOW_TROPHIES).
import type { CatalogEntry, MemberId, ResultRecord } from '@/kits/table-core-kit';
import { DAY_MS, TROPHY_MIN_LONGEST_MINUTES, TROPHY_POST_WINDOW_DAYS, TROPHY_WINS_NEEDED } from '../config';
import { inOrder, isFullGame, winnerOf } from './records';
import type { Members } from './records';

export type Family = CatalogEntry['family'];

export interface Handover {
  to: MemberId;
  from: MemberId | null;
  at: number;
  matchId: string;
  /** Winner first. */
  score: [number, number];
}

export interface TrophyState {
  family: Family;
  holder: MemberId | null;
  since: number | null;
  /** Series the holder has won since taking it. */
  defences: number;
  /** Wins in the series under way. */
  challenge: Record<MemberId, number>;
  /** Oldest first. */
  history: Handover[];
}

export function countsForTrophy(r: ResultRecord, e: CatalogEntry | undefined): boolean {
  return e !== undefined && r.mode === 'partner' && r.outcome.kind === 'win' && isFullGame(r) && e.minutes[1] >= TROPHY_MIN_LONGEST_MINUTES;
}

export function foldTrophy(family: Family, results: readonly ResultRecord[], catalog: readonly CatalogEntry[], members: Members): TrophyState {
  const entries = new Map(catalog.map((e) => [e.id, e]));
  const [a, b] = members;
  const state: TrophyState = { family, holder: null, since: null, defences: 0, challenge: { [a]: 0, [b]: 0 }, history: [] };
  for (const r of inOrder(results)) {
    const e = entries.get(r.game);
    if (e?.family !== family || !countsForTrophy(r, e)) continue;
    const winner = winnerOf(r);
    if (winner !== a && winner !== b) continue;
    const other = winner === a ? b : a;
    const wins = (state.challenge[winner] ?? 0) + 1;
    state.challenge[winner] = wins;
    if (wins < TROPHY_WINS_NEEDED) continue;
    if (state.holder === winner) state.defences += 1;
    else {
      state.history.push({ to: winner, from: state.holder, at: r.finishedAt, matchId: r.matchId, score: [wins, state.challenge[other] ?? 0] });
      state.holder = winner;
      state.since = r.finishedAt;
      state.defences = 0;
    }
    state.challenge = { [a]: 0, [b]: 0 };
  }
  return state;
}

/** Hand-overs recent enough for a feed line, so a couple with history never gets a burst of old news. */
export const newsworthy = (state: TrophyState, now: number): Handover[] =>
  state.history.filter((h) => now - h.at <= TROPHY_POST_WINDOW_DAYS * DAY_MS);
