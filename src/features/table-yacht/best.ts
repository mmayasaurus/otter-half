// My best card: one small private document per member. My partner never receives it.
import { useEffect } from 'react';
import { db, now, useDoc } from '@/core/sdk';
import type { Seat, TableSession } from '@/kits/table-core-kit';
import { cardTotal } from './points';
import { cardOf, isFull } from './rules';
import type { YachtEvent, YachtMove, YachtState } from './rules';
import { mergeBest } from './story';
import type { BestDoc } from './story';

export const BEST = 'table-yacht.best';

/** A practice slot is used again and again, so there the dice tell the matches apart. */
const matchKey = (matchId: string, s: YachtState, me: Seat): string => (matchId.startsWith('solo:') ? s.cur[me].seed : matchId);

/** Stores a finished card of mine if it is the best one. A plain write: it also works with no signal. */
export async function keepBest(s: YachtState, me: Seat, who: string, matchId: string): Promise<void> {
  if (s.play !== 'duel' || !isFull(s, me)) return;
  await db.load(BEST);
  const old = db.get<BestDoc>(BEST, who)?.data;
  const best = mergeBest(old, s.card, { best: cardTotal(cardOf(s, me)), at: now(), matchId: matchKey(matchId, s, me) });
  if (!best) return;
  const mine = best[s.card]!;
  // a merge goes into nested objects, so "this was the first one" has to be taken away by name
  await db.merge(BEST, who, { v: 1, [s.card]: { ...mine, first: mine.first ?? null } }, { private: true });
}

/** `stored`: my best so far. `here`: this very match set it. */
export function useBest(session: TableSession<YachtState, YachtMove, YachtEvent>, view: YachtState, me: Seat, over: boolean): { stored: number | null; here: 'first' | 'better' | null } {
  const { who } = session.seats[me];
  const { data } = useDoc<BestDoc>(BEST, who);
  const done = over && isFull(view, me);
  const { matchId } = session;
  useEffect(() => {
    if (!done) return;
    keepBest(view, me, who, matchId).catch((err: unknown) => console.error('[yacht] could not keep the best card', err));
    // once per finished match; the view does not change after that
  }, [done, matchId, who]);
  const known = data?.[view.card];
  return {
    stored: known?.best ?? null,
    here: done && known?.matchId === matchKey(matchId, view, me) ? (known.first ? 'first' : 'better') : null,
  };
}
