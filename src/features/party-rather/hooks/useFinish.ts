// The finish sequence (spec 4.10) and the once-only shared totals (5.3). Safe to run on every visit.
import { useEffect, useRef } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now, useDoc, useMe } from '@/core/sdk';
import { finishPlay, useFinishReceipt } from '@/kits/party-play-kit';
import type { FinishResult, PartySession } from '@/kits/party-play-kit';
import { COUNTED, COUNT_RETRY_MAX, MODULE_ID, TALLIES, TALLIES_ID } from '../config';
import { counts, handoffLine, playersOf, tierFor } from '../logic/score';
import { NO_TALLIES, feedText, tallyOps } from '../logic/tallies';
import type { DilemmaSummary, SplitSummary, Tallies } from '../logic/types';
import type { MyView } from './useViews';

type Summary = DilemmaSummary | SplitSummary;

export function useTallies(): Tallies {
  const { data } = useDoc<Tallies>(TALLIES, TALLIES_ID);
  return { ...NO_TALLIES, ...data };
}

/** Adds a session to the shared totals unless either phone already has. */
export async function countOnce(summary: Summary, sessionId: string, me: string): Promise<void> {
  if (!counts(summary)) return;
  await Promise.all([db.load(COUNTED), db.load(TALLIES)]);
  if (db.get(COUNTED, sessionId)) return;
  const best = db.get<Tallies>(TALLIES, TALLIES_ID)?.data.bestSync ?? 0;
  try {
    await db.batch(tallyOps(summary, sessionId, me, now(), best));
  } catch (err) {
    if (err instanceof ConflictError) return; // the other phone counted it first, as it should
    if (err instanceof OfflineError) return; // the lobby tries again on a later visit
    throw err;
  }
}

/** Sessions the shared totals never heard of (sealed in a tunnel, say), newest first, a few per visit (spec 5.3). */
export async function countMissed(sessions: readonly PartySession[], me: string): Promise<void> {
  await db.load(COUNTED);
  const missed = sessions.filter((s) => s.summary && counts(s.summary as Summary) && !db.get(COUNTED, s.id)).slice(0, COUNT_RETRY_MAX);
  for (const s of missed) await countOnce(s.summary as Summary, s.id, me);
}

/** Runs once I have reached the end; returns what I earned as soon as it is known. */
export function useFinish(session: PartySession, summary: Summary | undefined, view: MyView): FinishResult | undefined {
  const me = useMe();
  const receipt = useFinishReceipt(session.id);
  const { bestSync } = useTallies();
  const started = useRef(false);
  const due = Boolean(summary) && !view.loading && view.doc.finishedAt === undefined && session.status !== 'archived';

  useEffect(() => {
    if (!due || !summary || started.current) return;
    started.current = true;
    const run = async (): Promise<void> => {
      const players = playersOf(summary);
      const text = feedText(summary, bestSync);
      await finishPlay(session, {
        tier: tierFor(summary), outcome: { kind: 'shared' }, summary, participants: players.length ? players : [me.id], mode: session.mode,
        ...(text ? { feed: { text, link: link(MODULE_ID, `/s/${session.id}`) } } : {}),
        ...(summary.kind === 'split' ? { bests: { bestSync: summary.same } } : {}),
        stats: { plays: 1 }, summaryLine: handoffLine(summary),
      });
      void countOnce(summary, session.id, me.id).catch((err) => console.warn('[party-rather] totals', err));
      await view.patch({ finishedAt: now() });
    };
    run().catch((err) => {
      started.current = false; // the next visit tries again; the summary itself is already on screen
      console.warn('[party-rather] finishing', err);
    });
  }, [due, summary, session, view, me.id, bestSync]);

  return receipt;
}
