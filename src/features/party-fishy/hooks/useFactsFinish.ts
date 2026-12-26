// The end of a round (spec 4.10, 5.3): pay and record once, then add it to the shared totals once. Safe on every visit.
import { useEffect, useMemo, useRef } from 'react';
import { ConflictError, OfflineError, db, now, useCollection, useMe } from '@/core/sdk';
import { finishPlay, sessionLink, useFinishReceipt } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { COUNTED, COUNT_RETRY_MAX, LOG, RAFT, TALLIES } from '../config';
import { feedText, handoffLine, playersOf, tierFor } from '../logic/score';
import { NO_MEMBER, NO_RAFT, memberTallyId, roundOps, roundRecord } from '../logic/tallies';
import type { FactsSession, FactsSummary, MemberTally, RaftTally } from '../logic/types';
import type { MyView } from './useViews';

export interface Totals { raft: RaftTally; of: (member: string | undefined) => MemberTally }

export function useTotals(): Totals {
  const { docs } = useCollection<Partial<RaftTally & MemberTally>>(TALLIES);
  return useMemo(() => {
    const find = (id: string) => docs.find((d) => d.id === id)?.data;
    return {
      raft: { ...NO_RAFT, ...find(RAFT) },
      of: (member) => ({ ...NO_MEMBER, ...(member ? find(memberTallyId(member)) : undefined) }),
    };
  }, [docs]);
}

/** Runs a guarded batch: the other phone may have been quicker, and offline the lobby tries again later. */
export async function countOnce(id: string, ops: (best: number) => Parameters<typeof db.batch>[0]): Promise<void> {
  await Promise.all([db.load(COUNTED), db.load(TALLIES)]);
  if (db.get(COUNTED, id)) return;
  try {
    await db.batch(ops(db.get<RaftTally>(TALLIES, RAFT)?.data?.bestTogether ?? 0));
  } catch (err) {
    if (!(err instanceof ConflictError || err instanceof OfflineError)) throw err;
  }
}

async function countRound(session: FactsSession, summary: FactsSummary, me: string): Promise<void> {
  if (summary.played === 0) return;
  const at = now();
  await countOnce(session.id, (best) => roundOps(session.id, roundRecord(summary, session.config, session.finishedAt ?? at), me, at, best));
}

/** Rounds the totals never heard of (sealed in a tunnel, say), a few per visit. */
export async function countMissed(done: readonly FactsSession[], me: string): Promise<void> {
  await db.load(COUNTED);
  const missed = done.filter((s) => s.summary && s.summary.played > 0 && !db.get(COUNTED, s.id)).slice(0, COUNT_RETRY_MAX);
  for (const s of missed) await countRound(s, s.summary!, me);
}

/** Runs once I have reached the summary; returns what I earned as soon as it is known. */
export function useFactsFinish(session: FactsSession, summary: FactsSummary | undefined, view: MyView): FinishResult | undefined {
  const me = useMe();
  const receipt = useFinishReceipt(session.id);
  const started = useRef(false);
  const due = Boolean(summary) && !view.loading && view.doc.finishedAt === undefined && session.status !== 'archived';

  useEffect(() => {
    if (!due || !summary || started.current) return;
    started.current = true;
    const run = async (): Promise<void> => {
      const seat = summary.seats[0] === me.id ? 0 : 1;
      const players = playersOf(summary);
      const text = feedText(summary);
      await finishPlay(session, {
        tier: tierFor(summary.played),
        outcome: { kind: 'versus', winner: summary.winner === 'draw' ? 'draw' : summary.seats[summary.winner] },
        summary, participants: players.length ? players : [me.id], mode: 'facts',
        stats: { rounds: 1, truths: summary.truths[seat], landed: summary.landed[seat] }, bests: { together: summary.together },
        feed: text ? { text, link: sessionLink(session) } : null, summaryLine: handoffLine(summary),
      });
      void countRound(session, summary, me.id).catch((err) => console.warn(LOG, 'totals', err));
      await view.patch({ finishedAt: now() });
    };
    run().catch((err) => {
      started.current = false; // the next visit tries again; the summary itself is already on screen
      console.warn(LOG, 'finishing', err);
    });
  }, [due, summary, session, view, me.id]);

  return receipt;
}
