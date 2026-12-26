// Shared hooks: the raft context, live rows, the clock, arrivals and route-driven sheets.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { now, useCollection, useDoc } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import type { UsContext } from '@/kits/us-common-kit';
import { inboxDone, markSeen } from './actions';
import { ARRIVAL_GAP_MS, COLL, RIPPLE_LIFE_MS } from './constants';
import { arrivals, effectiveAt, pinnedSeenKeys, type Arrival, type ArrivalState } from './ripples';
import type { PawPrint, Ripple, Row, SeenDoc, SeenMap, Win } from './types';

const RaftContext = createContext<UsContext | null>(null);
export const RaftProvider = RaftContext.Provider;
export function useRaft(): UsContext {
  const raft = useContext(RaftContext);
  if (!raft) throw new Error('useRaft() is only available inside Ripples');
  return raft;
}

/** Live rows of one of this module's collections, without anything locked or malformed. */
export function useRows<T>(coll: string): { rows: Row<T>[]; loading: boolean } {
  const { docs, loading } = useCollection<T>(coll);
  const rows = useMemo(() => docs.filter((d) => d.data && !d.locked).map((d) => ({ id: d.id, data: d.data, pending: d.pending })), [docs]);
  return { rows, loading };
}

const NO_SEEN: SeenMap = {};
export function useSeen(me: string): { seen: SeenMap; loading: boolean } {
  const { data, loading } = useDoc<SeenDoc>(COLL.state, `seen.${me}`);
  return { seen: data?.ids ?? NO_SEEN, loading };
}

export interface Water extends ArrivalState {
  loading: boolean;
}
/** Everything the Pond is drawn from. */
export function useWater(me: string): Water {
  const ripples = useRows<Ripple>(COLL.ripples);
  const wins = useRows<Win>(COLL.wins);
  const prints = useRows<PawPrint>(COLL.prints);
  const { seen, loading } = useSeen(me);
  const busy = ripples.loading || wins.loading || prints.loading || loading;
  return useMemo(
    () => ({ me, ripples: ripples.rows, wins: wins.rows, prints: prints.rows, seen, loading: busy }),
    [me, ripples.rows, wins.rows, prints.rows, seen, busy],
  );
}

export function useVisible(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const onChange = (): void => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

/** The current time, refreshed exactly when a ripple arrives or drifts off, and at least once a minute. */
export function useWaterClock(ripples: Row<Ripple>[]): number {
  const [, setTick] = useState(0);
  const at = now();
  const visible = useVisible();
  let next = at + 60_000;
  for (const r of ripples) {
    const start = effectiveAt(r.data);
    if (start > at) next = Math.min(next, start);
    else if (start + RIPPLE_LIFE_MS > at) next = Math.min(next, start + RIPPLE_LIFE_MS);
  }
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setTick((n) => n + 1), Math.max(50, next - now() + 20));
    return () => clearTimeout(timer);
  }, [next, visible]);
  return at;
}

/**
 * Lets arrivals land one at a time, 600 ms apart, and only while the screen is actually being looked at.
 * `landed` holds the keys that have landed during this visit, before the private map has caught up.
 */
export function useArrivals(water: Water, at: number, onLand: (a: Arrival) => void): ReadonlySet<string> {
  const reduced = useReducedMotion();
  const visible = useVisible();
  const [landed, setLanded] = useState<ReadonlySet<string>>(() => new Set());
  const queue = useMemo(
    () => (water.loading ? [] : arrivals(water, at).filter((a) => a.keys.some((k) => !landed.has(k)))),
    [water, at, landed],
  );
  const latest = useRef({ queue, onLand, water });
  useEffect(() => {
    latest.current = { queue, onLand, water };
  });
  const lastAt = useRef(0);
  const head = queue[0]?.keys.join('|') ?? null;

  useEffect(() => {
    if (!head || !visible) return;
    const since = performance.now() - lastAt.current;
    const wait = lastAt.current === 0 ? 350 : Math.max(0, ARRIVAL_GAP_MS - since);
    const timer = setTimeout(() => {
      const { queue: waiting, onLand: land, water: state } = latest.current;
      const batch = reduced ? waiting : waiting.slice(0, 1);
      if (batch.length === 0) return;
      lastAt.current = performance.now();
      const keys = batch.flatMap((a) => a.keys);
      setLanded((prev) => new Set([...prev, ...keys]));
      markSeen(state.me, keys, { pinned: pinnedSeenKeys(state.wins, state.me) });
      batch.forEach(land);
    }, wait);
    return () => clearTimeout(timer);
  }, [head, visible, reduced]);

  return landed;
}

/** Clears the inbox items this screen answers simply by being open. `ripples` also sweeps items whose ripple is gone. */
export function useInboxSweep(keys: readonly string[], ripples: Row<Ripple>[] | null = null): void {
  const { items, dismiss } = useInbox();
  const { me } = useRaft();
  const ids = inboxDone(items, keys, ripples, me.id).join(' ');
  useEffect(() => {
    if (!ids) return;
    for (const id of ids.split(' ')) dismiss(id).catch((error: unknown) => console.warn('us-ripples: clearing the inbox failed', error));
  }, [ids, dismiss]);
}

/** The sheet's slide-out, and the longest this waits for the sheet's own history entry to go. */
const SHEET_EXIT_MS = 230;
const SHEET_ENTRY_MS = 1500;

/**
 * Open state of a sheet that lives at its own route: it slides out first, then the route goes back. An open sheet owns
 * a history entry on top of the route's, which the browser removes a moment after it closes. Opened from a link there is
 * nothing to go back to, so `nav.back()` replaces the current entry: that has to be the route's, not the sheet's.
 */
export function useRouteSheet(): { open: boolean; close: () => void } {
  const nav = useNav();
  const [open, setOpen] = useState(true);
  const back = useRef(nav.back);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const close = useCallback(() => {
    if (timer.current) return;
    setOpen(false);
    const since = performance.now();
    const leave = (): void => {
      const state = window.history.state as { ohOverlay?: number } | null;
      if (state?.ohOverlay && performance.now() - since < SHEET_ENTRY_MS) timer.current = setTimeout(leave, 40);
      else back.current();
    };
    timer.current = setTimeout(leave, SHEET_EXIT_MS);
  }, []);
  return { open, close };
}

/** True when text is set to about 130 % or more. */
export function useBigText(): boolean {
  const [big] = useState(() => parseFloat(getComputedStyle(document.documentElement).fontSize) >= 20.5);
  return big;
}
