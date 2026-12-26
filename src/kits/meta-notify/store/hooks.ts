// The hooks features use. All of them render from this phone's cache and update live.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { activityColl, COLL, DEVICE_PREF, NOTIFY_CONFIG } from '../config';
import { groupDays } from '../logic/feed';
import type { FeedDay } from '../logic/feed';
import { addMonths, dayKeyAt, monthsBetween, nextTimeOfDay, utcMonth } from '../logic/time';
import type { Platform } from '../platform';
import type { DeliveryState, FeedItem, Notice, NoticeClass, NotifyPrefs } from '../types';
import type { InboxSnapshot } from './inbox';
import { useKit } from './KitContext';

const DAY = 86_400_000;

/** Refused writes are reported by the SDK's own error channel; a tap must not also crash the screen. */
export function quietly(work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn('[meta-notify]', error));
}

export interface InboxView {
  /** All of mine from the last 14 days, not tucked away, newest first, at most 60. */
  items: Notice[];
  /** Mine, actionable, unresolved; partner class first, then newest. */
  waiting: Notice[];
  /** Today's app news, newest first. */
  bottle: Notice[];
  /** Unread partner and turn bottles. */
  unread: number;
  /** True until this phone's cache has been read. */
  loading: boolean;
  markRead(id: string): void;
  markAllRead(): void;
  /** Tuck away. Waiting items cannot be hidden. */
  hide(id: string): void;
}

export function useInboxSnapshot(): InboxSnapshot {
  const { inbox } = useKit();
  useEffect(() => {
    void inbox.load();
  }, [inbox]);
  return useSyncExternalStore(inbox.subscribe, inbox.snapshot, inbox.snapshot);
}

export function useInbox(): InboxView {
  const { inbox } = useKit();
  const { items, waiting, bottle, unread, loading } = useInboxSnapshot();
  return useMemo(() => ({
    items, waiting, bottle, unread, loading,
    markRead: (id: string) => quietly(inbox.markRead(id)),
    markAllRead: () => quietly(inbox.markAllRead()),
    hide: (id: string) => quietly(inbox.hide(id)),
  }), [inbox, items, waiting, bottle, unread, loading]);
}

export function useNotifyPrefs(): [NotifyPrefs, (patch: Partial<NotifyPrefs>) => void] {
  const { inbox } = useKit();
  useEffect(() => {
    void inbox.load();
  }, [inbox]);
  const get = useCallback(() => inbox.prefs(), [inbox]);
  const prefs = useSyncExternalStore(inbox.subscribe, get, get);
  const patch = useCallback((next: Partial<NotifyPrefs>) => quietly(inbox.setPrefs(next)), [inbox]);
  return [prefs, patch];
}

const NONE_MUTED: readonly NoticeClass[] = [];

/**
 * What I switched off for one group of modules, by the start of their ids: `useMutedClasses('rpg-')`. Such a bottle still
 * lands in my inbox, but brings no toast and no push, on none of my phones. Only I know.
 */
export function useMutedClasses(prefix: string): [readonly NoticeClass[], (next: readonly NoticeClass[]) => Promise<void>] {
  const { inbox } = useKit();
  const [{ muted }] = useNotifyPrefs();
  const set = useCallback((next: readonly NoticeClass[]) => inbox.setPrefs({ muted: { [prefix]: [...next] } }), [inbox, prefix]);
  return [muted?.[prefix] ?? NONE_MUTED, set];
}

/** True while a Bottle Post toast is on screen: for a kit whose own banner sits in the same place and can wait. */
export function useToastShowing(): boolean {
  const { toasts } = useKit();
  return useSyncExternalStore(toasts.subscribe, () => toasts.current() !== null, () => false);
}

export interface QuietTide {
  /** When it ends (server ms), or null when it is off. */
  until: number | null;
  /** Start it for 1, 4 or 24 hours, or end it with null. Only you know. */
  set(hours: 1 | 4 | 24 | null): void;
}

export function useQuietTide(): QuietTide {
  const { inbox, platform } = useKit();
  const [{ quietUntil }] = useNotifyPrefs();
  const [, wake] = useState(0);
  const now = platform.now();
  const until = quietUntil !== null && quietUntil > now ? quietUntil : null;
  useEffect(() => {
    if (until === null) return;
    return platform.later(() => wake((n) => n + 1), until - platform.now() + 20);
  }, [platform, until]);
  return useMemo(() => ({ until, set: (hours) => quietly(inbox.setQuietTide(hours)) }), [inbox, until]);
}

/** The stamp for a bottle I sent. Null for anything I did not send, or sent to myself. */
export function useNoticeDelivery(noticeId: string): DeliveryState | null {
  const { inbox } = useKit();
  useEffect(() => {
    void inbox.load();
  }, [inbox]);
  const get = useCallback(() => inbox.delivery(noticeId), [inbox, noticeId]);
  return useSyncExternalStore(inbox.subscribe, get, get);
}

export function useOnline(): boolean {
  const { platform } = useKit();
  return useSyncExternalStore(platform.subscribeOnline, platform.online, platform.online);
}

export function useDevicePref(key: 'longToasts'): [boolean, (on: boolean) => void] {
  const { platform } = useKit();
  const [on, setOn] = useState(() => platform.getPref(DEVICE_PREF[key], false));
  return [on, (next) => {
    platform.setPref(DEVICE_PREF[key], next);
    setOn(next);
  }];
}

/** My day now, re-rendering when it rolls over at 04:00. */
function useDayKey(p: Platform): string {
  const day = dayKeyAt(p.now(), p.tz());
  const [, roll] = useState(0);
  useEffect(() => {
    const at = nextTimeOfDay(p.now(), p.tz(), `0${NOTIFY_CONFIG.dayRolloverHour}:00`);
    return p.later(() => roll((n) => n + 1), at - p.now() + 50);
  }, [p, day]);
  return day;
}

/** Every moment in these months, live. `loading` is true until this phone's cache has been read. */
function useMoments(months: readonly string[]): { items: FeedItem[]; loading: boolean } {
  const { platform, wake } = useKit();
  const joined = months.join('|');
  const colls = useMemo(() => [COLL.moments, ...joined.split('|').map(activityColl)], [joined]);
  useEffect(() => {
    for (const coll of colls) void platform.load(coll);
  }, [platform, colls]);

  // A snapshot is the list of documents behind the view; it keeps its identity until one of them changes.
  const store = useMemo(() => {
    let last: unknown[] = [];
    return {
      subscribe(cb: () => void): () => void {
        const offs = [...colls.map((coll) => platform.subscribe(coll, cb)), platform.subscribeSession(cb)];
        return () => offs.forEach((off) => off());
      },
      get(): unknown[] {
        const next = [
          platform.me(), platform.partner(), colls.some((c) => platform.isLoading(c)), ...colls.map((c) => platform.list(c)),
        ];
        if (next.length !== last.length || next.some((v, i) => v !== last[i])) last = next;
        return last;
      },
    };
  }, [platform, colls]);
  const snap = useSyncExternalStore(store.subscribe, store.get, store.get);
  return useMemo(() => ({ items: wake.itemsIn(joined.split('|')), loading: snap[2] === true }), [wake, joined, snap]);
}

export interface FeedWindow { days: FeedDay[]; hidden: number; loading: boolean }

/** The newest `days` days in day order, cut at `limit`; `hidden` counts what the cut left out. */
export function useFeedWindow(days: number, limit: number): FeedWindow {
  const { platform } = useKit();
  const today = useDayKey(platform);
  const now = platform.now();
  const { items, loading } = useMoments(monthsBetween(now - (days + 1) * DAY, now));
  return useMemo(() => {
    const oldest = dayKeyAt(platform.now() - (days - 1) * DAY, platform.tz());
    const groups = groupDays(items, platform.tz(), platform.now()).filter((g) => g.day >= oldest);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    let room = limit;
    const cut: FeedDay[] = [];
    for (const g of groups) {
      if (room <= 0) break;
      cut.push({ ...g, items: g.items.slice(0, room) });
      room -= g.items.length;
    }
    return { days: cut, hidden: Math.max(0, total - limit), loading };
    // `today` moves the window along at the rollover.
  }, [platform, items, loading, days, limit, today]);
}

/** Moments of the last `days` days (default 2), today first, at most `limit` (default 20). */
export function useFeed(opts: { days?: number; limit?: number } = {}): FeedItem[] {
  const { days } = useFeedWindow(opts.days ?? NOTIFY_CONFIG.feed.homeDays, opts.limit ?? 20);
  return useMemo(() => days.flatMap((d) => d.items), [days]);
}

export interface FeedDays {
  days: FeedDay[];
  /** There are older days, or older months that have not been looked at yet. */
  hasEarlier: boolean;
  loadEarlier(): void;
  loading: boolean;
}

/** Months one press may reach back through while it looks for enough days. */
const MONTHS_PER_PAGE = 12;

/** The Wake by day: the last `days` (default 14) days that have moments; `loadEarlier` adds as many again. */
export function useFeedDays(opts: { days?: number } = {}): FeedDays {
  const { platform, wake } = useKit();
  const page = opts.days ?? NOTIFY_CONFIG.feed.pageDays;
  const today = useDayKey(platform);
  const [pages, setPages] = useState(1);
  const [reach, setReach] = useState(2);
  const reachLimit = useRef(MONTHS_PER_PAGE);

  const newest = utcMonth(platform.now());
  const first = wake.firstMonth();
  const months: string[] = [];
  for (let m = newest, i = 0; i < reach && (i === 0 || m >= first); i++, m = addMonths(m, -1)) months.push(m);
  const { items, loading } = useMoments(months);
  const groups = useMemo(
    () => groupDays(items, platform.tz(), platform.now()),
    // `today` renames "Today" and "Yesterday" at the rollover.
    [platform, items, today],
  );
  const olderMonths = months[months.length - 1]! > first;
  const want = page * pages;

  useEffect(() => {
    // Quiet stretches: reach further back by itself until the page is full.
    if (!loading && olderMonths && groups.length < want + 1 && reach < reachLimit.current) setReach((r) => r + 1);
  }, [loading, olderMonths, groups.length, want, reach]);

  const loadEarlier = useCallback(() => {
    reachLimit.current += MONTHS_PER_PAGE;
    setPages((n) => n + 1);
  }, []);
  const hasEarlier = groups.length > want || olderMonths;
  return useMemo(
    () => ({ days: groups.slice(0, want), hasEarlier, loadEarlier, loading }),
    [groups, want, hasEarlier, loadEarlier, loading],
  );
}

/** Raft-wide totals for keepsakes and recaps: moments of weight 2 or 3, and first reactions. Never per person. */
export function useWakeTotals(): { moments: number; reactions: number } {
  const { platform, wake } = useKit();
  useEffect(() => {
    void platform.load(COLL.totals);
  }, [platform]);
  const subscribe = useCallback((cb: () => void) => platform.subscribe(COLL.totals, cb), [platform]);
  const key = useSyncExternalStore(subscribe, () => JSON.stringify(wake.totals()), () => '{"moments":0,"reactions":0}');
  return useMemo(() => JSON.parse(key) as { moments: number; reactions: number }, [key]);
}
