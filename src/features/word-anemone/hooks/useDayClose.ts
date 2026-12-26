// Closing past days: whichever phone looks first writes the summary, and each phone settles what it still owes.
import { useEffect, useRef } from 'react';
import { db, now, session, useConnection } from '@/core/sdk';
import { raftDayKey, useRaftDay, wordMoment } from '@/kits/word-duo-kit';
import { DAILY_COLL, DAYS_COLL, KEEP_FOUND_DAYS, ME_COLL, MODULE, SWEEP_BATCH, dailyKey, foundColl, meId } from '../config';
import { daysToClose, daysToSweep, summarise } from '../logic/day';
import { momentsOwed } from '../logic/moments';
import { isDayKey } from '../logic/ring';
import { legalFinds, tideOf } from '../logic/score';
import type { DayDoc, DayKey, FoundDoc, MeDoc, RingPayload } from '../types';
import { claims } from './claims';
import { reportOwed, warn } from './report';

/** Days already looked at since the app started, so that a quiet day is not read again on every visit. */
const checked = new Set<string>();
const SWEEPS_PER_VISIT = 3;

export function memberOrder(): string[] {
  return [...(session.get().space?.members ?? [])].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1)).map((m) => m.id);
}

export async function closeDay(dayKey: DayKey): Promise<void> {
  const { me, partner } = session.get();
  const ringKey = dailyKey(dayKey);
  await Promise.all([db.load(DAILY_COLL), db.load(DAYS_COLL), db.load(ME_COLL)]);
  const ring = db.get<{ payload?: RingPayload }>(DAILY_COLL, ringKey)?.data.payload;
  const stored = db.get<DayDoc>(DAYS_COLL, dayKey)?.data;
  if (!me || !ring || stored?.swept) return;
  const finds = (await db.fetch<FoundDoc>(foundColl(ringKey))).filter((d) => !d.pending).map((d) => d.data);
  if (finds.length === 0) return;

  if (stored?.final?.n !== finds.length) {
    const soundings = db.list<MeDoc>(ME_COLL).some((d) => d.data?.ring === ringKey && d.data.soundingsAt !== undefined);
    const summary = summarise({
      letters: ring.letters, max: ring.maxScore, requiredCount: ring.requiredCount, finds,
      members: memberOrder(), soundings, closedAt: now(), closedBy: me.id,
    });
    await db.update<DayDoc>(DAYS_COLL, dayKey, (cur) => (!cur?.final || cur.final.n < finds.length ? { ...cur, ...summary } : cur));
  }
  // Bests are kept per member: each phone puts the day forward for its own, and the same value twice changes nothing.
  const final = db.get<DayDoc>(DAYS_COLL, dayKey)?.data.final;
  if (final) {
    await wordMoment(MODULE, { type: 'best', key: 'day-pct', value: final.pct, higherIsBetter: true });
    await wordMoment(MODULE, { type: 'best', key: 'day-words', value: final.words.length, higherIsBetter: true });
  }

  const tide = tideOf(legalFinds(finds, ring.letters), ring.maxScore, { joint: [me.id, partner?.id ?? null] });
  const reported = db.get<MeDoc>(ME_COLL, meId(ringKey, me.id))?.data.reported;
  await reportOwed(dayKey, momentsOwed(tide, me.id, partner?.id ?? null, reported), Math.max(...finds.map((f) => f.at)));
}

/** Long after a day is summarised its single words can go; the summary keeps the list. */
async function sweepDay(dayKey: DayKey): Promise<void> {
  const coll = foundColl(dailyKey(dayKey));
  const docs = await db.fetch<FoundDoc>(coll);
  if ((db.get<DayDoc>(DAYS_COLL, dayKey)?.data.final?.n ?? 0) < docs.length) return; // a late word: summarise it first
  for (let i = 0; i < docs.length; i += SWEEP_BATCH) {
    await db.batch(docs.slice(i, i + SWEEP_BATCH).map((d) => ({ op: 'del' as const, coll, id: d.id })));
  }
  await db.merge(DAYS_COLL, dayKey, { swept: true });
}

async function tidyUp(today: DayKey): Promise<void> {
  await claims.flush(); // late words first, so that the summary has them
  await Promise.all([db.load(DAILY_COLL), db.load(DAYS_COLL)]);
  const raft = session.get().space?.id ?? '';
  const played = db.list(DAILY_COLL).map((d) => d.id.slice(2)).filter(isDayKey);
  const days = db.list<DayDoc>(DAYS_COLL);
  const summarised = new Set(days.filter((d) => d.data?.final).map((d) => d.id));
  for (const dayKey of daysToClose(today, played, summarised, KEEP_FOUND_DAYS).reverse()) {
    const id = `${raft}|${dayKey}`;
    if (checked.has(id)) continue;
    await closeDay(dayKey);
    checked.add(id);
  }
  for (const dayKey of daysToSweep(today, days, KEEP_FOUND_DAYS).slice(0, SWEEPS_PER_VISIT)) await sweepDay(dayKey);
}

/** Mounted once by App. Runs on opening Anemone, at the rollover and whenever the connection returns. */
export function useDayClose(): void {
  const { dayKey, ready } = useRaftDay();
  const { online } = useConnection();
  const running = useRef(false);
  useEffect(() => {
    if (!ready || !online || running.current) return;
    running.current = true;
    tidyUp(raftDayKey())
      .catch(warn('a past day was not closed; the next visit tries again'))
      .finally(() => {
        running.current = false;
      });
  }, [dayKey, ready, online]);
}
