// React plumbing shared by the kit's hooks: live lists, a shared minute clock, and the engine's heartbeat.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { day } from '@/core/services';
import { db, now, useSession } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { COVE } from './constants';
import { watchPearlMode } from './pearlMode';
import { settle } from './settle';
import { BASE_COLLS, cached, crewOrNull } from './store';
import type { LocalDay } from './types';

/** Live documents of several collections. The outer array keeps its identity until one of them changes. */
export function useLists(names: readonly string[]): Doc[][] {
  const joined = names.join('|');
  const store = useMemo(() => {
    const colls = joined ? joined.split('|') : [];
    let last: Doc[][] = colls.map((c) => db.list(c));
    return {
      colls,
      subscribe(cb: () => void): () => void {
        const offs = colls.map((c) => db.subscribe(c, cb));
        return () => offs.forEach((off) => off());
      },
      get(): Doc[][] {
        const next = colls.map((c) => db.list(c));
        if (next.every((list, i) => list === last[i])) return last;
        last = next;
        return last;
      },
    };
  }, [joined]);
  const status = useSession().status;
  useEffect(() => {
    if (status === 'ready') for (const c of store.colls) void cached(c);
  }, [store, status]);
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

// One ticker for every time-based view (expiring naps, the evening window). It stops while the page is hidden.
const MINUTE = 60_000;
const tickers = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
const minuteNow = (): number => Math.floor(now() / MINUTE);
const tick = (): void => {
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') for (const fn of [...tickers]) fn();
};
function onTick(cb: () => void): () => void {
  tickers.add(cb);
  if (!timer) {
    timer = setInterval(tick, 10_000);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', tick);
  }
  return () => {
    tickers.delete(cb);
    if (tickers.size || !timer) return;
    clearInterval(timer);
    timer = null;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', tick);
  };
}
/** The current minute (epoch ms, rounded down); re-renders when it changes. */
export function useMinute(): number {
  return useSyncExternalStore(onTick, minuteNow, minuteNow) * MINUTE;
}

let known = { minute: Number.NaN, day: '' };
/** Asking the platform for the date costs a time zone lookup, and every hook asks on every render: once a minute will do. */
const dayNow = (): LocalDay => {
  const minute = minuteNow();
  if (minute !== known.minute) known = { minute, day: day.today() };
  return known.day;
};
/** My local day; re-renders within seconds of midnight. */
export function useDayKey(): LocalDay {
  return useSyncExternalStore(onTick, dayNow, dayNow);
}

// The heartbeat: while any kit hook is mounted, the reconciler runs at once, on reconnect, and every 30 s.
let mounted = 0;
let unwatch: (() => void) | null = null;
let beat: ReturnType<typeof setInterval> | null = null;
const run = (): void => { if (crewOrNull()) void settle(); };
const onOnline = (): void => { run(); setTimeout(run, 3000); };

function retain(): () => void {
  if (mounted++ === 0) {
    beat = setInterval(run, COVE.settleEveryMs);
    window.addEventListener('online', onOnline);
    unwatch = watchPearlMode();
  }
  return () => {
    if (--mounted > 0) return;
    if (beat) clearInterval(beat);
    beat = null;
    unwatch?.();
    unwatch = null;
    window.removeEventListener('online', onOnline);
  };
}

/** Every data hook of the kit calls this once: it keeps the engine loaded and settled. */
export function useEngine(): void {
  const { status, me } = useSession();
  const meId = me?.id;
  useEffect(retain, []);
  useEffect(() => {
    if (status !== 'ready' || !meId) return;
    for (const c of BASE_COLLS) void cached(c);
    run();
  }, [status, meId]);
}
