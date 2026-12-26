// Turns what happens on today's ring into rewards, notices and feed posts, each once.
import { useEffect, useRef, useState } from 'react';
import { db, session, useConnection, useDoc } from '@/core/sdk';
import { useFeatureBadge } from '@/core/services';
import { raftDayKey, useBothPlayedTally } from '@/kits/word-duo-kit';
import { DAILY_COLL, ME_COLL, MODULE, dailyKey, foundColl, meId } from '../config';
import { isFirstBloom, momentsOwed, rankToTell } from '../logic/moments';
import { legalFinds, tideOf } from '../logic/score';
import type { Tide } from '../logic/score';
import type { DayKey, FoundDoc, MeDoc, RingPayload } from '../types';
import { claims } from './claims';
import { announceBloom, announceRank, clearMyNotices, mergeMe, reportOwed, warn } from './report';
import type { People } from './usePeople';

/**
 * The day's first full bloom is news for the partner and the feed. Mounted once by App: a word found offline may be
 * confirmed on any screen of this module.
 */
export function useBloomNews(): void {
  useEffect(
    () =>
      claims.onSettled(({ ringKey, find, outcome }) => {
        const today = raftDayKey();
        if (outcome !== 'confirmed' || !find.bloom || ringKey !== dailyKey(today)) return;
        const letters = db.get<{ payload?: RingPayload }>(DAILY_COLL, ringKey)?.data.payload?.letters;
        const { me, partner } = session.get();
        if (!letters || !me) return;
        const others = db.list<FoundDoc>(foundColl(ringKey)).filter((d) => !d.pending && d.id !== find.w).map((d) => d.data);
        const earlier = tideOf(legalFinds(others, letters), 0, { joint: [me.id, partner?.id ?? null] });
        if (isFirstBloom(earlier, find)) void announceBloom(today).catch(warn('the full bloom was not announced'));
      }),
    [],
  );
}

export function useDailyMoments(input: {
  dayKey: DayKey;
  /** from confirmed words only */
  tide: Tide | null;
  people: People;
  partnerHere: boolean;
}): void {
  const { dayKey, tide, people, partnerHere } = input;
  const ringKey = dailyKey(dayKey);
  const meIdNow = people.me.id;
  const partnerId = people.partner?.id ?? null;
  const { data: mine, loading } = useDoc<MeDoc>(ME_COLL, meId(ringKey, meIdNow));
  const tally = useBothPlayedTally(MODULE);

  // ---- finish, together, "we both played" ----
  const reported = mine?.reported;
  const busy = useRef(false);
  const tallied = useRef('');
  const crowned = useRef('');
  const [round, setRound] = useState(0);
  const { online } = useConnection();
  useEffect(() => {
    if (!tide || loading) return;
    const owed = momentsOwed(tide, meIdNow, partnerId, reported);
    // The kit marks the day it is now. A ring left on screen past the turn of the day must not count for the new one.
    if (owed.includes('tally') && !tally.today && tallied.current !== dayKey && raftDayKey() === dayKey) {
      tallied.current = dayKey;
      tally.markToday().catch(warn('the shared day was not counted'));
    }
    const due = owed.filter((m) => m !== 'tally' && !(m === 'king' && crowned.current === dayKey));
    if (busy.current || due.length === 0) return;
    busy.current = true;
    if (due.includes('king')) crowned.current = dayKey;
    reportOwed(dayKey, due)
      .then(() => {
        busy.current = false;
        setRound((n) => n + 1); // something else may have come due meanwhile
      })
      .catch((error: unknown) => {
        busy.current = false;
        crowned.current = ''; // offline, most likely: the next word or the returning connection tries again
        warn('a result was not reported')(error);
      });
  }, [tide, loading, reported, meIdNow, partnerId, dayKey, tally, online, round]);

  // ---- did I add anything on this visit? ----
  const claimed = useRef(false);
  useEffect(
    () =>
      claims.onSettled(({ ringKey: key, outcome }) => {
        if (key === ringKey && outcome === 'confirmed') claimed.current = true;
      }),
    [ringKey],
  );

  // ---- on leaving: tell the partner how high it got ----
  const told = useRef(0);
  const latest = useRef({ rank: tide?.rank ?? 1, total: tide?.total ?? 0, told: mine?.notifiedRank ?? 0, here: partnerHere, paired: partnerId !== null });
  useEffect(() => {
    latest.current = { rank: tide?.rank ?? 1, total: tide?.total ?? 0, told: Math.max(mine?.notifiedRank ?? 0, told.current), here: partnerHere, paired: partnerId !== null };
  });
  useEffect(() => {
    claimed.current = false;
    told.current = 0;
    const leave = (): void => {
      const { rank, total, told: known, here, paired } = latest.current;
      const tell = rankToTell({ rank, told: Math.max(known, told.current), claimed: claimed.current, paired });
      if (!tell) return;
      told.current = tell;
      void mergeMe(ringKey, { notifiedRank: tell }).catch(warn('the rank was not noted'));
      if (!here) void announceRank(dayKey, tell, total).catch(warn('the rank was not announced'));
    };
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') leave();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [ringKey, dayKey]);

  // ---- items about this ring are done once I look at it ----
  const unread = useFeatureBadge(MODULE);
  useEffect(() => {
    const clear = (): void => {
      if (document.visibilityState === 'visible') void clearMyNotices(dayKey).catch(warn('an inbox item was not cleared'));
    };
    clear();
    document.addEventListener('visibilitychange', clear);
    return () => document.removeEventListener('visibilitychange', clear);
  }, [dayKey, unread]);
}
