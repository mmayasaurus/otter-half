// The Tide's daily code on this Raft: whose results are in, and what follows once both are (spec 5.2 and 7).
import { useCallback, useEffect, useMemo } from 'react';
import { celebrate } from '@/core/fx';
import { db, now, useCollection, useDoc, useSession } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { activity, day as days, notify, rewards, stats } from '@/core/services';
import { DAILY } from './content';
import { KEEP_DAYS, dailyCode, docId, draftRows, marked, resultDoc } from './daily';
import type { DailyDoc, DraftDoc } from './daily';
import type { Code, Row } from './rules';

const FEATURE = 'table-code-breaker';
const RESULTS = 'table-code-breaker.daily';
const DRAFTS = 'table-code-breaker.draft';
export const DAILY_LINK = '/f/table-code-breaker/daily';

export interface DailyBook {
  loading: boolean;
  me: Member | null;
  partner: Member | null;
  spaceId: string;
  code: Code;
  /** My guesses today, marked: the finished ones, or how far I have got. */
  rows: Row[];
  /** My result for today is in. */
  mine: DailyDoc | null;
  /** Theirs, once it is open to me. */
  theirs: DailyDoc | null;
  /** They have had a go, whatever came of it. */
  theyDid: boolean;
  resultOf(day: string, who: Member | null): DailyDoc | null;
}

/** Everything that is known about one day. Safe where nobody is signed in: it then stays empty. */
export function useDaily(day: string): DailyBook {
  const { me, partner, space } = useSession();
  const { docs, loading } = useCollection<DailyDoc>(RESULTS);
  const draft = useDoc<DraftDoc>(DRAFTS, me?.id ?? null);
  const resultOf = useCallback((on: string, who: Member | null): DailyDoc | null => (who ? (docs.find((d) => d.id === docId(on, who.id))?.data ?? null) : null), [docs]);
  const spaceId = space?.id ?? '';
  const code = useMemo(() => dailyCode(spaceId, day), [spaceId, day]);
  const mine = resultOf(day, me);
  const rows = useMemo(() => marked(code, mine ? mine.rows : draftRows(draft.data, day)), [code, mine, draft.data, day]);
  return {
    loading: loading || draft.loading, me, partner, spaceId, code, rows, mine, theirs: resultOf(day, partner), resultOf,
    theyDid: partner !== null && docs.some((d) => d.id === docId(day, partner.id)),
  };
}

export function keepDraft(me: Member, day: string, rows: string[]): void {
  void db.set<DraftDoc>(DRAFTS, me.id, { v: 1, day, rows }, { private: true });
}

/** My go is over. The result is sealed with the day, so the server opens both at once when the second one arrives. */
export function finishDaily(book: DailyBook, day: string, rows: readonly Row[]): void {
  const { me } = book;
  if (!me) return;
  void db.set<DailyDoc>(RESULTS, docId(day, me.id), resultDoc(day, me.id, rows, now()), { sealed: day });
  void db.del(DRAFTS, me.id);
  void rewards.grant({ feature: FEATURE, reason: DAILY.reward, shells: 5, key: `${FEATURE}:daily:${day}:${me.id}` });
  void stats.record(FEATURE, { result: 'done', vs: 'solo', mode: 'daily', key: `daily:${day}` });
  if (book.theyDid) void notify.partner({ feature: FEATURE, kind: 'info', title: DAILY.noticeTitle, body: DAILY.noticeBody, link: DAILY_LINK, key: `code-daily:${day}` });
}

const settling = new Set<string>();

/** Both results of a day are open: pay the Pearl once, tell the feed once, and remember it in my own document. */
async function settlePair(day: string, mine: DailyDoc, theirs: DailyDoc, me: Member, partner: Member): Promise<void> {
  const key = `${FEATURE}:daily-both:${day}`;
  const receipt = await rewards.grant({ feature: FEATURE, reason: DAILY.pairReward, pearls: 1, key });
  if (receipt.pearls > 0) celebrate('pearls', { sound: 'pearl' });
  if (mine.solved && theirs.solved) {
    // the same order on both phones, whoever gets here first
    const [a, b] = [{ id: me.id, name: me.name, used: mine.used }, { id: partner.id, name: partner.name, used: theirs.used }].sort((x, y) => (x.id < y.id ? -1 : 1));
    await activity.post({ feature: FEATURE, together: true, icon: '🐚', text: DAILY.feed(a!.name, a!.used, b!.name, b!.used), key });
  }
  await db.merge<DailyDoc>(RESULTS, docId(day, me.id), { paired: true });
}

/** Looks at today and yesterday, on the lobby and on the daily screen. */
export function useSettlePairs(today: string): void {
  const { me, partner } = useSession();
  const { docs } = useCollection<DailyDoc>(RESULTS);
  useEffect(() => {
    if (!me || !partner) return;
    for (const on of [today, days.add(today, -1)]) {
      const mine = docs.find((d) => d.id === docId(on, me.id))?.data;
      const theirs = docs.find((d) => d.id === docId(on, partner.id))?.data;
      const once = docId(on, me.id);
      if (!mine || !theirs || mine.paired || settling.has(once)) continue;
      settling.add(once);
      settlePair(on, mine, theirs, me, partner)
        .catch((err: unknown) => console.warn('[code-breaker] the daily pair is settled another time', err))
        .finally(() => settling.delete(once));
    }
  }, [docs, me, partner, today]);
}

/** My own old results go. Nobody looks further back than a week. */
export function useTidyDaily(today: string): void {
  const { me } = useSession();
  const { docs, loading } = useCollection<DailyDoc>(RESULTS);
  const meId = me?.id;
  useEffect(() => {
    if (loading || !meId) return;
    const last = days.add(today, -KEEP_DAYS);
    const old = (d: Doc<DailyDoc>): boolean => d.id.endsWith(`.${meId}`) && d.id.slice(0, 10) < last;
    for (const d of docs) if (old(d)) void db.del(RESULTS, d.id);
  }, [loading, docs, meId, today]);
}
