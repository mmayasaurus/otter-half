// The kit's background life (spec 4.13): one lazily started settle sweep per page, the outcome outbox and pruning.
import { db, now, session } from '@/core/sdk';
import type { BatchOp, Doc } from '@/core/sdk';
import { day } from '@/core/services';
import { getPref, setPref } from '@/core/prefs';
import type { ChallengeDoc, ChaseEntryDoc } from '../logic/challenge';
import { dailyCollection } from '../logic/daily';
import type { DayDoc } from '../logic/daily';
import { shiftDay } from '../logic/seeds';
import { CLOSED_KEEP_MS, listHeaders, settleChallenges } from './challenges';
import { dailyCollections, pinToday, settleDaily } from './daily';
import { C, background, loadFresh, who, whoOrNull } from './io';
import { flushOutbox, settleWeek } from './outcomes';
import type { OutcomeDoc } from './outcomes';
import { settleAllSeries } from './series';
import { setSweep, sweepNow, sweepSoon } from './signal';

const DAY_MS = 86_400_000;
const PRUNE_PREF = 'arcade-kit.lastPrune';
const PRUNE_MAX = 40;
const FEATURE_SEAL_KEEP_MS = 60 * DAY_MS;

const WATCHED = [C.challenges, C.sealed, C.entries, C.weeks];
const PRELOAD = [C.bests, C.comfort, C.rivalry, C.weeks, C.challenges, C.entries, C.sealed, C.ghosts];

let startedFor: string | null = null;
let stop: Array<() => void> = [];
let midnight: ReturnType<typeof setTimeout> | null = null;
let expiry: ReturnType<typeof setTimeout> | null = null;
let waiting = false;

const isDay = (coll: string): boolean => coll.startsWith('arcade-kit.daily.');

async function sweep(): Promise<void> {
  const w = whoOrNull();
  if (!w) return;
  const today = day.today();
  await loadFresh(C.challenges, C.entries, C.sealed, C.weeks, C.rivalry, C.comfort, C.links, ...dailyCollections(today));
  if (whoOrNull()?.me.id !== w.me.id) return;
  // One part going wrong must not keep the others from settling.
  for (const [what, run] of [
    ['daily pin', pinToday], ['challenges', settleChallenges], ['daily', settleDaily], ['outbox', flushOutbox],
    ['series', async () => settleAllSeries()], ['week', async () => settleWeek()], ['prune', pruneOncePerDay],
  ] as const) {
    try {
      await run();
    } catch (error) {
      console.warn(`[arcade-kit] settling ${what}`, error);
    }
  }
  armExpiry();
}

/**
 * A page that stays open wakes up when the next open challenge drifts. Only expiries still to come count: one that is
 * past and still open (offline, or a run in progress) waits for the ordinary triggers, so this can never spin.
 */
function armExpiry(): void {
  if (expiry) clearTimeout(expiry);
  expiry = null;
  const at = now();
  const next = listHeaders().reduce(
    (soonest, { data }) => (data.status === 'open' && data.expiresAt > at ? Math.min(soonest, data.expiresAt) : soonest), Infinity,
  );
  if (startedFor && next < Infinity) expiry = setTimeout(() => sweepSoon(0), Math.min(next - at + 1000, DAY_MS));
}

function armMidnight(): void {
  if (midnight) clearTimeout(midnight);
  midnight = setTimeout(() => {
    watchDays();
    sweepSoon(0);
    armMidnight();
  }, Math.min(day.msUntilTomorrow() + 500, DAY_MS));
}

let daySubs: Array<() => void> = [];
function watchDays(): void {
  daySubs.forEach((off) => off());
  daySubs = dailyCollections(day.today()).map((coll) => db.subscribe(coll, () => sweepSoon()));
}

function start(memberKey: string): void {
  startedFor = memberKey;
  setSweep(sweep);
  for (const coll of PRELOAD) background(`load ${coll}`, () => db.load(coll));
  for (const coll of WATCHED) stop.push(db.subscribe(coll, () => sweepSoon()));
  watchDays();
  stop.push(() => daySubs.forEach((off) => off()));
  if (typeof window !== 'undefined') {
    const wake = (): void => sweepSoon(500);
    const visible = (): void => {
      if (document.visibilityState === 'visible') wake();
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', visible);
    stop.push(() => {
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', visible);
    });
  }
  armMidnight();
  void sweepNow();
}

function halt(): void {
  stop.forEach((off) => off());
  stop = [];
  daySubs = [];
  if (midnight) clearTimeout(midnight);
  midnight = null;
  if (expiry) clearTimeout(expiry);
  expiry = null;
  startedFor = null;
}

/** Called lazily by every hook and function of the kit. Cheap when already running. */
export function ensureKit(): void {
  const w = whoOrNull();
  const key = w ? `${w.spaceId}/${w.me.id}` : null;
  if (key && key === startedFor) return;
  if (startedFor) halt();
  if (key) start(key);
  if (waiting) return;
  waiting = true;
  // Signing in, signing out and a second partner joining all change what there is to settle.
  let partner = w?.partner?.id;
  session.subscribe(() => {
    const cur = whoOrNull();
    if (!cur) {
      if (startedFor) halt();
      return;
    }
    if (startedFor !== `${cur.spaceId}/${cur.me.id}`) ensureKit();
    else if (cur.partner?.id !== partner) sweepSoon();
    partner = cur.partner?.id;
  });
}

// ---------------------------------------------------------------- pruning

async function pruneOncePerDay(): Promise<void> {
  const w = who();
  const today = day.today();
  const mark = `${w.me.id}:${today}`;
  if (getPref(PRUNE_PREF, '') === mark) return;
  await loadFresh(C.outcomes, C.ghosts, C.drafts, dailyCollection(shiftDay(today, -30)));
  const ops = pruneOps(w.me.id, today, now());
  if (ops.length) await db.batch(ops);
  setPref(PRUNE_PREF, mark);
}

/**
 * Up to 40 deletions: challenge leftovers and outcome keys after 30 days, feature-scoped sealed documents after 60,
 * bare day pins after 30. Only documents created by me, plus shared headers. Bests, rivalry, weeks, co-op records,
 * comfort and both-dipped days are kept for good.
 */
export function pruneOps(me: string, today: string, at: number): BatchOp[] {
  const ops: BatchOp[] = [];
  const del = (doc: Pick<Doc, 'coll' | 'id'>): void => {
    if (ops.length < PRUNE_MAX) ops.push({ op: 'del', coll: doc.coll, id: doc.id });
  };
  const old = (stamp: number, keep: number): boolean => at - stamp > keep;
  const headers = new Map(db.list<ChallengeDoc>(C.challenges).map((d) => [d.id, d]));

  for (const doc of headers.values()) {
    if (doc.data?.status !== 'open' && old(doc.data?.closedAt ?? doc.createdAt, CLOSED_KEEP_MS)) del(doc);
  }
  /** The challenge is gone, or closed long ago; and the leftover itself is old enough to be sure. */
  const orphan = (challengeId: string, doc: Doc): boolean => {
    const header = headers.get(challengeId)?.data;
    if (header) return header.status !== 'open' && old(header.closedAt ?? 0, CLOSED_KEEP_MS);
    return old(doc.updatedAt, CLOSED_KEEP_MS);
  };
  for (const doc of db.list<ChaseEntryDoc>(C.entries)) {
    if (doc.createdBy === me && orphan(doc.id.split('.')[0]!, doc)) del(doc);
  }
  for (const doc of db.list(C.ghosts)) {
    if (doc.createdBy === me && doc.id.startsWith('ch.') && orphan(doc.id.split('.')[1]!, doc)) del(doc);
  }
  const monthAgo = shiftDay(today, -30);
  for (const doc of db.list(C.sealed)) {
    if (doc.createdBy !== me) continue;
    const key = doc.id.slice(0, doc.id.lastIndexOf('.'));
    if (/^d-\d{4}-\d{2}-\d{2}$/.test(key)) {
      const raftDay = key.slice(2);
      const kept = db.get<DayDoc>(dailyCollection(raftDay), raftDay)?.data;
      if (raftDay < monthAgo && (kept?.scores || !kept)) del(doc);
    } else if (/^c-[a-z0-9]{18}$/.test(key)) {
      if (orphan(key.slice(2), doc)) del(doc);
    } else if (old(doc.updatedAt, FEATURE_SEAL_KEEP_MS)) del(doc);
  }
  for (const doc of db.list<OutcomeDoc>(C.outcomes)) {
    if (doc.createdBy === me && old(doc.data?.at ?? doc.createdAt, CLOSED_KEEP_MS)) del(doc);
  }
  for (const doc of db.list(C.drafts)) if (doc.createdBy === me && old(doc.updatedAt, CLOSED_KEEP_MS)) del(doc);
  for (const coll of new Set([dailyCollection(today), dailyCollection(monthAgo)])) {
    if (!isDay(coll)) continue;
    for (const doc of db.list<DayDoc>(coll)) {
      if (doc.id < monthAgo && !doc.data?.both && !doc.data?.scores) del(doc);
    }
  }
  return ops;
}

export { sweepNow, sweepSoon };
