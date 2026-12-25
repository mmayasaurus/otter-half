// Turns what happens on today's ring into rewards, notices and feed posts, each once.
import { useEffect, useRef } from 'react';
import { db, useDoc } from '@/core/sdk';
import { useFeatureBadge } from '@/core/services';
import { useBothPlayedTally } from '@/kits/word-duo-kit';
import { ME_COLL, MODULE, dailyKey, foundColl, meId } from '../config';
import { isFirstBloom, momentsOwed, rankToTell } from '../logic/moments';
import { legalFinds, tideOf } from '../logic/score';
import type { Tide } from '../logic/score';
import type { DayKey, FoundDoc, MeDoc, RingPayload } from '../types';
import { claims } from './claims';
import { announceBloom, announceRank, clearMyNotices, mergeMe, reportOwed, warn } from './report';
import type { People } from './usePeople';

export function useDailyMoments(input: {
  dayKey: DayKey;
  ring: RingPayload | null;
  /** from confirmed words only */
  tide: Tide | null;
  people: People;
  partnerHere: boolean;
}): void {
  const { dayKey, ring, tide, people, partnerHere } = input;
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
  useEffect(() => {
    if (!tide || loading) return;
    const owed = momentsOwed(tide, meIdNow, partnerId, reported);
    if (owed.includes('tally') && !tally.today && tallied.current !== dayKey) {
      tallied.current = dayKey;
      tally.markToday().catch(warn('the shared day was not counted'));
    }
    const due = owed.filter((m) => m !== 'tally' && !(m === 'king' && crowned.current === dayKey));
    if (busy.current || due.length === 0) return;
    busy.current = true;
    if (due.includes('king')) crowned.current = dayKey;
    reportOwed(dayKey, due)
      .catch(warn('a result was not reported'))
      .finally(() => {
        busy.current = false;
      });
  }, [tide, loading, reported, meIdNow, partnerId, dayKey, tally]);

  // ---- my own claims, as they are confirmed ----
  const claimed = useRef(false);
  const letters = ring?.letters;
  const max = ring?.maxScore;
  useEffect(() => {
    if (!letters || max === undefined) return;
    return claims.onSettled(({ ringKey: key, find, outcome }) => {
      if (key !== ringKey || outcome !== 'confirmed') return;
      claimed.current = true;
      const others = db.list<FoundDoc>(foundColl(ringKey)).filter((d) => !d.pending && d.id !== find.w).map((d) => d.data);
      const earlier = tideOf(legalFinds(others, letters), max, { joint: [meIdNow, partnerId] });
      if (isFirstBloom(earlier, find)) void announceBloom(dayKey).catch(warn('the full bloom was not announced'));
    });
  }, [letters, max, ringKey, meIdNow, partnerId, dayKey]);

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
