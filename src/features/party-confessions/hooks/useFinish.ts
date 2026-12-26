// The finish sequence (spec 4.10), the once-only totals and titles (5.3), and what the lobby puts right later.
import { useEffect, useMemo, useRef } from 'react';
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, now, useCollection, useDoc, useMe } from '@/core/sdk';
import { finishPlay, saveKeepsake, useFinishReceipt } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { COUNTED, MODULE_ID, REPAIR_MAX, SHELF_TEXT_MAX, SHELF_TITLE_MAX, TALLIES, TALLIES_ID, TITLES } from '../config';
import { feedFor, handoffLine, playersOf, tierFor } from '../logic/score';
import { NO_TALLIES, countOps, counts } from '../logic/tallies';
import { clip } from '../logic/text';
import { isNewTitle } from '../logic/titles';
import type { ConfSession, Seats, Summary, Tallies, TitleDoc } from '../logic/types';
import type { SessionNotes } from './useViews';

export function useTallies(): Tallies {
  const { data } = useDoc<Tallies>(TALLIES, TALLIES_ID);
  return useMemo(() => ({ ...NO_TALLIES, ...data }), [data]);
}

export interface TitleRow extends TitleDoc { id: string }
export function useTitles(): { loading: boolean; titles: ReadonlyMap<string, TitleRow> } {
  const { docs, loading } = useCollection<TitleDoc>(TITLES);
  return useMemo(() => ({ loading: loading && docs.length === 0, titles: new Map(docs.filter((d) => d.data).map((d) => [d.id, { ...d.data, id: d.id }])) }), [docs, loading]);
}

/** Adds a session to the shared totals and writes its titles, unless either phone already has. */
async function countOnce(summary: Summary, session: ConfSession, me: string): Promise<void> {
  if (!counts(summary)) return;
  await Promise.all([db.load(COUNTED), db.load(TITLES)]); // a cold cache must not make an old title look new
  if (db.get(COUNTED, session.id)) return;
  try {
    await db.batch(countOps(summary, session, me, now(), (id) => !db.get(TITLES, id)));
  } catch (err) {
    // The other phone was first, as it should be; or there is no connection, and the lobby tries again on a later visit.
    if (err instanceof ConflictError || err instanceof OfflineError) return;
    throw err;
  }
}

/** Puts a title on the Sandbar shelf. The keepsake id comes from the title, so repeating this changes nothing. */
async function shelve(id: string, seats: Seats): Promise<void> {
  const doc = db.get<TitleDoc>(TITLES, id)?.data;
  if (!doc?.text || doc.keepsakeId || !(doc.holder === 'both' || seats.includes(doc.holder))) return;
  const keepsakeId = `kt.${id}`;
  await saveKeepsake({
    moduleId: MODULE_ID, kind: 'title', title: clip(doc.text, SHELF_TITLE_MAX), by: doc.holder === 'both' ? [...seats] : [doc.holder],
    preview: { text: clip(doc.text, SHELF_TEXT_MAX), glyph: '🎖️' }, link: link(MODULE_ID, `/t/${id}`),
  }, { id: keepsakeId, announce: false });
  await db.merge(TITLES, id, { keepsakeId });
}

/** Sessions the totals never heard of and titles that never reached the shelf (finished in a tunnel, say): a few per visit. */
export async function repair(done: readonly ConfSession[], me: string, seats: Seats): Promise<void> {
  await Promise.all([db.load(COUNTED), db.load(TITLES)]);
  const missed = done.filter((s) => s.summary && counts(s.summary) && !db.get(COUNTED, s.id)).slice(0, REPAIR_MAX);
  for (const s of missed) await countOnce(s.summary!, s, me);
  const loose = db.list<TitleDoc>(TITLES).filter((d) => d.data?.text && !d.data.keepsakeId).slice(0, REPAIR_MAX);
  for (const d of loose) await shelve(d.id, seats);
}

/** Runs once I have reached the end; returns what I earned as soon as it is known. */
export function useFinish(session: ConfSession, summary: Summary | undefined, notes: SessionNotes): FinishResult | undefined {
  const me = useMe();
  const receipt = useFinishReceipt(session.id);
  const started = useRef(false);
  const due = Boolean(summary) && !notes.loading && notes.mine.finishedAt === undefined && session.status !== 'archived';

  useEffect(() => {
    if (!due || !summary || started.current) return;
    started.current = true;
    const run = async (): Promise<void> => {
      await db.load(TITLES);
      const fresh = summary.kind === 'which' ? summary.titles.filter((t) => isNewTitle(db.get<TitleDoc>(TITLES, t.id)?.data, session.id)).length : 0;
      const text = feedFor(summary, fresh);
      const players = playersOf(summary);
      await finishPlay(session, {
        tier: tierFor(summary), outcome: { kind: 'shared' }, summary, participants: players.length > 0 ? players : [me.id], mode: session.mode,
        feed: text ? { text, link: link(MODULE_ID, `/s/${session.id}`) } : null,
        ...(summary.kind === 'never' ? { stats: { discoveries: summary.discoveries } } : {}),
        summaryLine: handoffLine(summary),
      });
      const shelf = async (): Promise<void> => {
        await countOnce(summary, session, me.id);
        if (summary.kind === 'which') for (const t of summary.titles) await shelve(t.id, summary.seats);
      };
      void shelf().catch((err) => console.warn('[party-confessions] totals and titles', err));
      await notes.patch({ finishedAt: now() });
    };
    run().catch((err) => {
      started.current = false; // the next visit tries again; the summary itself is already on screen
      console.warn('[party-confessions] finishing', err);
    });
  }, [due, summary, session, notes, me.id]);

  return receipt;
}
