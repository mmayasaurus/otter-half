// How an evening is going (spec 4.10): slot states are read off the matches and results that carry its tag, never stored.
import type { MemberId, ModuleId, ResultRecord } from '@/kits/table-core-kit';
import type { NightMinutes } from '../config';
import type { NightSlot, SlotId } from './draft';
import type { MatchRow } from './matches';
import { inOrder, isFullGame, outcomeLine, winnerOf } from './records';
import type { Members } from './records';

export type NightStatus = 'draft' | 'proposed' | 'done' | 'called-off';

/** `table-nook.nights/{nightId}` */
export interface NightDoc {
  v: 1;
  minutes: NightMinutes;
  slots: Record<SlotId, NightSlot>;
  status: NightStatus;
  by: MemberId;
  /** "I'm in" times; the proposer is in from the start. */
  in: Record<MemberId, number>;
  stake?: string;
  proposedAt?: number;
  finishedAt?: number;
  closedBy?: MemberId;
  reason?: 'duplicate';
  result?: NightScore;
}

export type SlotState =
  | { kind: 'open' }
  | { kind: 'playing'; matchId: string; waitingOn: MemberId[]; shelved: boolean }
  | { kind: 'done'; matchId: string; winner: MemberId | 'draw'; line: string; finishedAt: number };

export interface NightScore {
  wins: Record<MemberId, number>;
  draws: number;
  played: number;
  /** null until all three are done. */
  winner: MemberId | 'tie' | null;
}

export function slotState(
  nightId: string, slot: Pick<NightSlot, 'game'>, rows: readonly MatchRow[], results: readonly ResultRecord[], names: Record<MemberId, string>,
): SlotState {
  const ours = (x: { game: ModuleId; mode: string; tags: Record<string, string> }): boolean =>
    x.tags.night === nightId && x.game === slot.game && x.mode === 'partner';
  const done = inOrder(results.filter((r) => ours(r) && isFullGame(r)))[0];
  if (done) {
    const winner = winnerOf(done);
    return {
      kind: 'done', matchId: done.matchId, winner: winner === 'together' || winner === 'tide' ? 'draw' : winner, line: outcomeLine(done, names),
      finishedAt: done.finishedAt,
    };
  }
  const row = rows.filter((r) => ours(r) && r.status !== 'over').sort((a, b) => (a.matchId < b.matchId ? -1 : 1))[0];
  return row ? { kind: 'playing', matchId: row.matchId, waitingOn: row.waitingOn, shelved: row.status === 'shelved' } : { kind: 'open' };
}

export function nightScore(states: readonly SlotState[], [a, b]: Members): NightScore {
  const score: NightScore = { wins: { [a]: 0, [b]: 0 }, draws: 0, played: 0, winner: null };
  for (const s of states) {
    if (s.kind !== 'done') continue;
    score.played += 1;
    if (s.winner === 'draw') score.draws += 1;
    else score.wins[s.winner] = (score.wins[s.winner] ?? 0) + 1;
  }
  if (states.length > 0 && score.played === states.length) {
    const [wa, wb] = [score.wins[a]!, score.wins[b]!];
    score.winner = wa === wb ? 'tie' : wa > wb ? a : b;
  }
  return score;
}

/** The evening both phones look at: the oldest one still open. */
export function openNight<T extends { id: string; data: Pick<NightDoc, 'status'> }>(docs: readonly T[]): T | null {
  const open = docs.filter((d) => d.data.status === 'draft' || d.data.status === 'proposed');
  return open.reduce<T | null>((best, d) => (best === null || d.id < best.id ? d : best), null);
}

/** Drafts of mine that lost the race against another open evening and have nothing started. */
export function duplicates<T extends { id: string; data: Pick<NightDoc, 'status' | 'by'> }>(
  docs: readonly T[], me: MemberId, started: (nightId: string) => boolean,
): T[] {
  const open = openNight(docs);
  return docs.filter((d) => d.data.status === 'draft' && d.data.by === me && d.id !== open?.id && !started(d.id));
}
