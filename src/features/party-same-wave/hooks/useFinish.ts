// The finish sequence (spec 4.11) and the once-only shared totals (5.3). Safe to run on every visit.
import { useEffect, useRef } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now, useDoc, useMe } from '@/core/sdk';
import { finishPlay, useFinishReceipt } from '@/kits/party-play-kit';
import type { FinishResult, PartySession } from '@/kits/party-play-kit';
import { COUNTED, COUNT_RETRY_MAX, DRAFTS, MODULE_ID, TALLIES, TALLIES_ID } from '../config';
import { playersOf, tierFor, valueOf } from '../logic/score';
import { NO_TALLIES, bestSoFar, counts, feedText, handoffLine, isBest, tallyOps } from '../logic/tallies';
import type { Counted, Summary, Tallies } from '../logic/types';
import type { MyView } from './useViews';

export function useTallies(): Tallies {
  const { data } = useDoc<Tallies>(TALLIES, TALLIES_ID);
  return { ...NO_TALLIES, ...data };
}

const talliesNow = (): Tallies => ({ ...NO_TALLIES, ...db.get<Tallies>(TALLIES, TALLIES_ID)?.data });

/** Adds a session to the shared totals unless either phone already has. The totals are loaded first (spec 5.3). */
export async function countOnce(summary: Summary, sessionId: string, me: string): Promise<void> {
  if (!counts(summary)) return;
  await Promise.all([db.load(COUNTED), db.load(TALLIES)]);
  if (db.get(COUNTED, sessionId)) return;
  try {
    await db.batch(tallyOps(summary, sessionId, me, now(), isBest(summary, talliesNow())));
  } catch (err) {
    if (err instanceof ConflictError) return; // the other phone counted it first, as it should
    if (err instanceof OfflineError) return; // the lobby tries again on a later visit
    throw err;
  }
}

/** Sessions the shared totals never heard of (finished in a tunnel, say), a few per visit. */
export async function countMissed(sessions: readonly PartySession[], me: string): Promise<void> {
  await db.load(COUNTED);
  const missed = sessions.filter((s) => s.summary && counts(s.summary as Summary) && !db.get(COUNTED, s.id)).slice(0, COUNT_RETRY_MAX);
  for (const s of missed) await countOnce(s.summary as Summary, s.id, me);
}

/** Runs once I have reached the end; returns what I earned as soon as it is known. */
export function useFinish(session: PartySession, summary: Summary | undefined, view: MyView): FinishResult | undefined {
  const me = useMe();
  const receipt = useFinishReceipt(session.id);
  const started = useRef(false);
  const due = Boolean(summary) && !view.loading && view.doc.finishedAt === undefined && session.status !== 'archived';

  useEffect(() => {
    if (!due || !summary || started.current) return;
    started.current = true;
    const run = async (): Promise<void> => {
      await Promise.all([db.load(TALLIES), db.load(COUNTED)]);
      const totals = talliesNow();
      const counted = db.get<Counted>(COUNTED, session.id)?.data;
      // Whoever came first has decided whether this was a best. Afterwards the totals already hold this very run.
      const best = session.summary ? Boolean((session.summary as Summary).best) : counted ? counted.best : isBest(summary, totals);
      const record: Summary = best ? { ...summary, best: true } : summary;
      const players = playersOf(summary);
      const { tier, outcome } = players.length ? tierFor(summary, best) : { tier: 'none' as const, outcome: { kind: 'shared' as const } };
      const text = feedText(summary, best, counted ? valueOf(summary) : bestSoFar(summary, totals));
      await finishPlay(session, {
        tier, outcome, summary: record, participants: players.length ? players : [me.id], mode: session.mode,
        feed: text ? { text, link: link(MODULE_ID, `/s/${session.id}`) } : null,
        ...(summary.full ? { bests: summary.kind === 'buoy' ? { buoyBest: summary.points } : { echoBest: summary.echoes } } : {}),
        summaryLine: handoffLine(summary),
      });
      void countOnce(summary, session.id, me.id).catch((err) => console.warn('[party-same-wave] totals', err));
      await view.patch({ finishedAt: now() });
      const draft = `${session.id}.${me.id}`;
      if (db.get(DRAFTS, draft)) await db.del(DRAFTS, draft);
    };
    run().catch((err) => {
      started.current = false; // the next visit tries again; the summary itself is already on screen
      console.warn('[party-same-wave] finishing', err);
    });
  }, [due, summary, session, view, me.id]);

  return receipt;
}
