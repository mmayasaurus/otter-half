// Finishing a day, settling it once for both of you, and closing days that are over (spec 4.8 and 7).
import { useEffect, useMemo, useRef } from 'react';
import { link } from '@/core/nav';
import { db, now, OfflineError, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import type { MemberId } from '@/kits/word-kit';
import { DuoError, raftDayClose, raftDayKey, useBothPlayedTally, useSealedRound, wordMoment } from '@/kits/word-duo-kit';
import type { SealedHandle } from '@/kits/word-duo-kit';
import {
  allEnded, allSolved, closingResult, dayMember, didNothing, MODULE, storedResult, syncMoments, TALLY_MARKS, tideFor, weekdayName,
} from './rules';
import { COLL, keep, progressId, readProgress, saveProgress, useDayRecords, useProgress, useStoredTable } from './store';
import type { DayProgress, DayRecord, DayResult, OpenTable, SyncMoment, TideId } from './types';

function report(what: string): (error: unknown) => void {
  return (error) => {
    if (!(error instanceof OfflineError)) console.warn(`word-tide-table: ${what}`, error);
  };
}

/** One job per key at a time on this phone, however many screens ask for it. */
const running = new Set<string>();
function once(key: string, job: () => Promise<void>): void {
  if (running.has(key)) return;
  running.add(key);
  job().catch(report(key)).finally(() => running.delete(key));
}

type Submit = SealedHandle<DayResult>['submit'];

/** Seals my result. False when the round had already closed: the result is late then and goes to the day record. */
async function seal(submit: Submit, result: DayResult): Promise<boolean> {
  try {
    await submit(result);
    return true;
  } catch (error) {
    // Another device of mine was quicker: that result stands.
    if (error instanceof DuoError && error.code === 'already-submitted') return true;
    if (error instanceof DuoError && error.code === 'closed') return false;
    throw error;
  }
}

/** My line in the open record of a day that is over. */
const fileDay = (mine: DayResult, late: boolean): Promise<unknown> =>
  db.merge(COLL.days, mine.dayKey, {
    dayKey: mine.dayKey, members: { [mine.member]: { ...dayMember(mine), ...(late ? { late: mine } : {}) } },
  });

/** What finishing my own day is worth. Each part has a flag, set before the call, so it happens once. */
async function payMyDay(dayKey: string, me: MemberId, mine: DayResult): Promise<void> {
  const sent = () => readProgress(dayKey, me)?.sent;
  if (!sent()?.finished) {
    await saveProgress(dayKey, me, { sent: { finished: true } });
    await wordMoment(MODULE, {
      type: 'finished', ref: dayKey, mode: 'solo', outcome: allSolved(mine) ? 'clear' : 'miss', score: mine.total,
    });
  }
  if (!sent()?.bestDay) {
    await saveProgress(dayKey, me, { sent: { bestDay: true } });
    await wordMoment(MODULE, { type: 'best', key: 'day-drops', value: mine.total, higherIsBetter: true });
  }
}

/**
 * Seals my result the moment my third bite has ended, without a button. Mounted wherever a scored day can end or be
 * looked at, so a crash in between is caught up with next time.
 */
export function useDayRound(dayKey: string, table: OpenTable | null): SealedHandle<DayResult> {
  const me = useMe();
  const { progress, loading } = useProgress(dayKey);
  const handle = useSealedRound<DayResult>(MODULE, dayKey, {
    closesAt: raftDayClose(dayKey),
    notify: {
      title: `${dayKey === raftDayKey() ? 'Today' : weekdayName(dayKey)}'s tide is in`,
      body: 'Your reveal is ready.', link: link(MODULE, `/reveal/${dayKey}`),
    },
  });
  const { round, submit } = handle;

  const done = allEnded(progress);
  const settled = Boolean(progress?.submittedAt && progress.sent?.finished && progress.sent.bestDay);
  useEffect(() => {
    if (loading || round.loading || !table || !progress || !done || settled) return;
    once(`day ${dayKey}`, async () => {
      const mine = round.mine ?? closingResult(dayKey, me.id, progress, table, now());
      if (!round.mine && !progress.submittedAt && !(await seal(submit, mine))) await fileDay(mine, true);
      if (!progress.submittedAt) await saveProgress(dayKey, me.id, { submittedAt: now() });
      if (mine.complete) await payMyDay(dayKey, me.id, mine);
    });
  }, [loading, round, submit, table, progress, done, settled, dayKey, me.id]);

  const tangle = progress?.tangle;
  const cleanUntangle = Boolean(tangle?.solved && !tangle.calm && tangle.nudges.length === 0 && tangle.ms !== undefined);
  const bestSent = progress?.sent?.bestTangle === true;
  useEffect(() => {
    if (loading || !cleanUntangle || bestSent) return;
    once(`best ${dayKey}`, async () => {
      await saveProgress(dayKey, me.id, { sent: { bestTangle: true } });
      await wordMoment(MODULE, { type: 'best', key: 'tangle-ms', value: tangle!.ms!, higherIsBetter: false });
    });
  }, [loading, cleanUntangle, bestSent, tangle, dayKey, me.id]);
  return handle;
}

// ---- a day you both played -------------------------------------------------------------------------------------

/**
 * Settles a both-played day exactly once across both phones: whoever's compare-and-set lands pays the day.
 * `count` is the tally with this day in it, or null when the day does not move it.
 */
export async function settleDay(mine: DayResult, theirs: DayResult, count: number | null): Promise<void> {
  const { dayKey } = mine;
  const combined = mine.total + theirs.total;
  let won = false;
  await db.load(COLL.days);
  await db.update<DayRecord>(COLL.days, dayKey, (current) => {
    won = current?.settled !== true;
    if (!won) return undefined; // the other phone was first: nothing changes
    const line = (r: DayResult) => ({ ...current?.members?.[r.member], ...dayMember(r) });
    return {
      ...current,
      dayKey,
      members: { ...current?.members, [mine.member]: line(mine), [theirs.member]: line(theirs) },
      bothPlayed: true, combined, tide: tideFor(combined), settled: true, ...(count === null ? {} : { count }),
    };
  });
  if (won) await payDay(dayKey, combined, count);
}

/**
 * The rewards and posts of a settled day. Every one has a key both phones share, so making the calls again never pays
 * or posts twice. A call this phone began before the app was closed is skipped as a duplicate: then the day stays
 * unpaid, and the other phone makes sure of it.
 */
export async function payDay(dayKey: string, combined: number, count: number | null): Promise<void> {
  const shore = link(MODULE, `/shore/${dayKey}`);
  const post = (key: string, feedText: string) =>
    wordMoment(MODULE, { type: 'milestone', key, feedText, link: shore, icon: '🌊', together: true });

  const paid = await wordMoment(MODULE, { type: 'together', ref: dayKey, reason: 'tide-table' });
  const calls = [paid];
  if (combined === 18) calls.push(await post(`king-tide:${dayKey}`, 'rode a King Tide: a perfect Tide Table for both'));
  if (count !== null && TALLY_MARKS.includes(count)) {
    calls.push(await post(`tally:${count}`, `read the Tide Table together for the ${count}th time`));
  }
  const patch = { ...(paid.pearls > 0 ? { pearls: paid.pearls } : {}), ...(calls.some((c) => c.skipped) ? {} : { paid: true }) };
  if (Object.keys(patch).length > 0) await db.merge(COLL.days, dayKey, patch);
}

/** How long the phone that settled a day gets to pay it before either phone steps in. */
const PAY_GRACE_MS = 4000;

/** Runs settleDay when a day turns out to be both-played. Offline it waits for the connection. */
function useSettle(dayKey: string, mine: DayResult | null, theirs: DayResult | null): DayRecord | undefined {
  const { online } = useConnection();
  const { records, loading } = useDayRecords();
  const record = records.get(dayKey);
  const { days, today } = useBothPlayedTally(MODULE);
  const { loading: tallyLoading } = useCollection(COLL.tally);
  const due = online && !loading && !tallyLoading && record?.settled !== true && Boolean(mine?.complete && theirs?.complete);
  const count = today ? null : days + 1;
  useEffect(() => {
    if (due && mine && theirs) once(`settle ${dayKey}`, () => settleDay(mine, theirs, count));
  }, [due, mine, theirs, count, dayKey]);

  const owed = online && !loading && record?.settled === true && record.paid !== true;
  const combined = record?.combined ?? 0;
  const counted = record?.count ?? null;
  useEffect(() => {
    if (!owed) return;
    const timer = setTimeout(() => once(`pay ${dayKey}`, () => payDay(dayKey, combined, counted)), PAY_GRACE_MS);
    return () => clearTimeout(timer);
  }, [owed, combined, counted, dayKey]);
  return record;
}

/** The sealed result, or the one that came too late to be sealed. */
function useResults(dayKey: string, round: SealedHandle<DayResult>['round']): { mine: DayResult | null; theirs: DayResult | null } {
  const me = useMe();
  const partner = usePartner();
  const { records } = useDayRecords();
  const record = round.closed ? records.get(dayKey) : undefined;
  const { mine: sealed, theirs: revealed } = round;
  // One identity per stored result: effects and the reveal's timers hang on it.
  const mine = useMemo(() => sealed ?? storedResult(record?.members?.[me.id]?.late), [sealed, record, me.id]);
  const theirs = useMemo(
    () => revealed ?? (partner ? storedResult(record?.members?.[partner.id]?.late) : null),
    [revealed, record, partner],
  );
  return { mine, theirs };
}

export interface DayOutcome {
  handle: SealedHandle<DayResult>;
  mine: DayResult | null;
  /** Null until I may see it. */
  theirs: DayResult | null;
  /** Both of you finished all three. */
  both: boolean;
  combined: number;
  tide: TideId;
  moments: SyncMoment[];
  /** Pearls this day paid. */
  pearls: number;
}

/** Everything a screen needs to show a day, and the once-only settling of a day you both played. */
export function useDayOutcome(dayKey: string, table: OpenTable | null): DayOutcome {
  const handle = useDayRound(dayKey, table);
  const { mine, theirs } = useResults(dayKey, handle.round);
  const pearls = useSettle(dayKey, mine, theirs)?.pearls ?? 0;
  return useMemo(() => {
    const both = Boolean(mine?.complete && theirs?.complete);
    const combined = both ? mine!.total + theirs!.total : 0;
    return { handle, mine, theirs, both, combined, tide: tideFor(combined), moments: both ? syncMoments(mine!, theirs!) : [], pearls };
  }, [handle, mine, theirs, pearls]);
}

// ---- closing a day that is over --------------------------------------------------------------------------------

/**
 * Files whatever I did on a past day so my partner's shoreline can show it. A result is only ever built after the
 * compare-and-set on my own progress went through: that proves this phone holds the newest version, so a day played
 * on another device (or not yet downloaded) is never overwritten with an empty one.
 */
export async function closeDay(dayKey: string, me: MemberId, table: OpenTable, handle: () => SealedHandle<DayResult>): Promise<void> {
  await Promise.all([db.load(COLL.progress), db.load(COLL.sealed), db.load(COLL.days)]);
  if (handle().round.mine) return void (await fileDay(handle().round.mine!, false));

  const before = readProgress(dayKey, me);
  // A half-finished day waits for the end of the grace: its bite may still be going.
  if (now() < raftDayClose(dayKey) && !allEnded(before)) return;
  const doc = await db.update<DayProgress>(
    COLL.progress, progressId(dayKey, me), (p) => ({ ...p, dayKey, closedAt: now() }), { private: true },
  );
  if (handle().round.mine) return void (await fileDay(handle().round.mine!, false));
  if (doc?.data.submittedAt) return; // sealed from another device: it is on its way here

  const mine = closingResult(dayKey, me, doc?.data, table, now());
  const played = !didNothing(mine);
  const late = played && !(await seal(handle().submit, mine));
  await fileDay(mine, late);
  if (played) await saveProgress(dayKey, me, { submittedAt: now() });
  if (mine.complete) await payMyDay(dayKey, me, mine);
}

/** Renders nothing. One per past day, because the sealed round is a hook. */
export function DayCloser({ dayKey }: { dayKey: string }): null {
  const me = useMe();
  const { online, syncing } = useConnection();
  const { stored } = useStoredTable(dayKey);
  const { records, loading } = useDayRecords();
  const handle = useSealedRound<DayResult>(MODULE, dayKey, { closesAt: raftDayClose(dayKey), notify: false });
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });

  const table = stored?.table ?? null;
  const { round } = handle;
  const filed = records.get(dayKey)?.members?.[me.id] !== undefined;
  const calm = online && !syncing && !loading && !round.loading;
  // `closed` and `mine` are here to try again when the grace ends or a result arrives from my other device.
  const { closed, myDone } = round;
  useEffect(() => {
    if (!calm || filed || !table) return;
    once(`day ${dayKey}`, () => closeDay(dayKey, me.id, table, () => latest.current));
  }, [calm, filed, table, closed, myDone, dayKey, me.id]);

  const { mine, theirs } = useResults(dayKey, round);
  useSettle(dayKey, mine, theirs);
  return null;
}

export function markRevealSeen(dayKey: string, me: MemberId): void {
  if (!readProgress(dayKey, me)?.revealSeenAt) keep(saveProgress(dayKey, me, { revealSeenAt: now() }));
}
