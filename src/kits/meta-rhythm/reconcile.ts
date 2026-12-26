// The loop that makes everything come out right whichever phone was first, offline or closed half-way (spec 4.11).
// Single-flight and debounced; every step is idempotent, so running it too often is only a little wasteful.
import { RHYTHM } from './config';
import { observe, playOnSurface, readSeen, setWaitingMilestone, writeSeen } from './ceremonies';
import type { Moment } from './ceremonies';
import { subscribeDay, today } from './clock';
import { addDays, dayKeyAt } from './daykey';
import { emit } from './events';
import { isBoth } from './marks';
import { healPaw, resolvePending } from './pawhold';
import { COLL } from './config';
import { awayNow } from './ashore';
import { crew, db, serverNow } from './platform';
import { port } from './ports';
import { receiptFor, receiptsSettled } from './purse';
import { countDays } from './raftdays';
import { dayPairId, healDays } from './stamp';
import { allDays, isCaughtUp, pawState, raftState, start, subscribe, whenLoaded, zoneOf } from './store';
import type { WeekDoc, ZoneDoc } from './docs';
import { t } from './strings';
import { countTides } from './tide';
import { onWake } from './wake';
import type { DayKey, MemberId } from './types';

let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let again = false;

/** Ask for a run soon. Many requests in a short time become one run. */
export function requestReconcile(): void {
  if (running) {
    again = true;
    return;
  }
  if (timer !== undefined) return;
  timer = setTimeout(() => {
    timer = undefined;
    void reconcileNow();
  }, RHYTHM.reconcileDebounceMs);
}
onWake(requestReconcile);

/** Run every step once, now. Resolves when nothing asked for another run meanwhile. */
export function reconcileNow(): Promise<void> {
  running ??= (async () => {
    do {
      again = false;
      await run();
    } while (again);
  })()
    .catch((err: unknown) => console.warn('[meta-rhythm] reconcile stopped early; it will run again', err))
    .finally(() => {
      running = null;
    });
  return running;
}

async function run(): Promise<void> {
  await whenLoaded();
  if (!crew()) return;
  await writeZone();
  await healDays();
  await countDays();
  await countTides();
  await resolvePending();
  await healPaw();
  await receiptsSettled(RHYTHM.receiptWaitMs);
  celebrate();
}

/** The partner's phone needs my zone to know which day it is for me. */
async function writeZone(): Promise<void> {
  const c = crew();
  if (!c) return;
  const tz = zoneOf();
  if (db.get<ZoneDoc>(COLL.zones, c.me)?.data?.tz === tz) return;
  await db.set<ZoneDoc>(COLL.zones, c.me, { tz, at: serverNow() });
}

let awayBefore: { who: MemberId; ashore: boolean } | null = null;

function celebrate(): void {
  const c = crew();
  if (!c || !isCaughtUp()) return;
  const who = `${c.raftId}/${c.me}`;
  const { moments, seen } = observe(readSeen(), {
    who, me: c.me, today: today(), at: serverNow(),
    bothDays: allDays().filter((d) => isBoth(d.data, c.members)).map((d) => d.id),
    raft: raftState(), paw: pawState(),
    weeks: db.list<WeekDoc>(COLL.weeks).flatMap((d) => (d.data ? [d.data] : [])),
  });
  writeSeen(seen);
  for (const m of moments) tell(m, who);

  if (c.partner) {
    const away = awayNow(c.partner);
    if (awayBefore?.who === c.partner && awayBefore.ashore !== (away !== null)) {
      emit({ type: 'ashore', memberId: c.partner, ashore: away !== null, ...(away ? { until: away.until } : {}) });
    }
    awayBefore = { who: c.partner, ashore: away !== null };
  }
}

/** The line names the day it is about: often this is the first thing seen the morning after. */
function bothLine(day: DayKey, n: number): string {
  const now = today();
  if (day === now) return t.any('both', { n }, { seed: day });
  return day === addDays(now, -1) ? t.any('bothYesterday', { n }, { seed: day }) : t('both.2', { n });
}
function pawLine(live: boolean): 'paw.held.live' | 'paw.found' | 'paw.found.earlier' {
  if (live) return 'paw.held.live';
  const at = pawState().last?.at;
  return at !== undefined && dayKeyAt(at, zoneOf()) === today() ? 'paw.found' : 'paw.found.earlier';
}

function tell(m: Moment, who: string): void {
  switch (m.kind) {
    case 'both': {
      const receipt = receiptFor(dayPairId(m.day));
      emit({ type: 'both-in', day: m.day, togetherDays: m.togetherDays, ...(receipt ? { receipt } : {}) });
      if (m.fresh && !playOnSurface({ ...m, receipt })) {
        port('toast', { title: t('toast.both'), body: bothLine(m.day, m.togetherDays), icon: '🐚' });
      }
      return;
    }
    case 'paw': {
      const receipt = receiptFor(m.pairId);
      emit({ type: 'paw-complete', pairId: m.pairId, live: m.live, ...(receipt ? { receipt } : {}) });
      if (m.fresh && !playOnSurface({ ...m, receipt })) {
        port('toast', { title: t('toast.paw'), body: t(pawLine(m.live)), icon: '🐾' });
      }
      return;
    }
    case 'tide':
      emit({ type: 'tide-tier', week: m.week, tier: m.tier });
      if (m.fresh && !playOnSurface(m)) {
        port('toast', { title: t('toast.tide.title'), body: t(`tide.reached.${m.tier}`), icon: '🌊' });
      }
      return;
    case 'milestone':
      setWaitingMilestone(who, m.n);
      emit({ type: 'milestone', n: m.n, day: m.day });
  }
}

/** Keep the loop running while the app is open (RhythmHost). Returns the stop function. */
export function runReconciler(): () => void {
  start();
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') requestReconcile();
  };
  const offs = [subscribe(requestReconcile), subscribeDay(requestReconcile)];
  window.addEventListener('online', requestReconcile);
  document.addEventListener('visibilitychange', onVisible);
  requestReconcile();
  return () => {
    offs.forEach((off) => off());
    window.removeEventListener('online', requestReconcile);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
