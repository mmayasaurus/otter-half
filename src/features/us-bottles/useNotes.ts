// Hooks over the kits: who we are, what is in the bay, what I sent, what is in my tin.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { db, now, useCollection, useDoc, type Member } from '@/core/sdk';
import { deviceZone, notify, useInbox } from '@/core/services';
import { useKeepsakes, useKeyDates, useUs, type KeyDate } from '@/kits/us-common-kit';
import { useEnvelope, useEnvelopes } from '@/kits/us-seal-kit';
import { bayChanges, bayGroups, hasInk, nextReadyDelay, placesOf, type BayGroups, type BayPlace } from './logic';
import {
  CAPSULES, DAY, DRAFTS, FEATURE, LIMITS, MARKS, NOTES, isDrop, metaOf,
  type Bottle, type BottleBody, type BottleDraft, type Capsule, type CapsuleRow, type LetterMark, type LocalDay,
} from './model';
import { clearNotices, noticeKey, quietly, runReadyNotices, tidyNotices } from './store';
import { runCapsuleNotices } from './capsuleStore';

export interface Us {
  me: Member;
  partner: Member | null;
  /** the partner's name, or "your partner" before they join */
  name: string;
  /** the same, for the start of a sentence */
  Name: string;
  today: LocalDay;
  myTz: string;
  theirTz: string | undefined;
}
export function useBottleUs(): Us {
  const { me, partner, profile, today } = useUs();
  const theirTz = partner ? profile.places[partner.id]?.tz : undefined;
  return useMemo(() => ({
    me, partner, today, theirTz, myTz: deviceZone(), name: partner?.name ?? 'your partner', Name: partner?.name ?? 'Your partner',
  }), [me, partner, today, theirTz]);
}

/** Re-renders every 30 seconds, when the app comes back to the front, and once after `delay` ms. */
export function useTick(delay?: number): number {
  const [n, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    const timer = setInterval(bump, LIMITS.tickMs);
    const onShow = (): void => {
      if (document.visibilityState === 'visible') bump();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);
  useEffect(() => {
    if (delay === undefined) return;
    const timer = setTimeout(bump, delay + 40);
    return () => clearTimeout(timer);
  }, [delay, n]);
  return n;
}

const noDrops = (list: Bottle[]): Bottle[] => list.filter((e) => !isDrop(e));

export const useBottle = (id: string | undefined): Bottle | undefined => useEnvelope<BottleBody>(NOTES, id);
/** Everything I corked, newest first. Capsule drops are not bottles. */
export function useSent(): Bottle[] {
  const sent = useEnvelopes<BottleBody>(NOTES, { box: 'sent' });
  return useMemo(() => noDrops(sent).sort((a, b) => b.createdAt - a.createdAt), [sent]);
}
export const useNotesLoading = (): boolean => db.isLoading(NOTES);

export function useBay(tz: string): BayGroups {
  const inbox = useEnvelopes<BottleBody>(NOTES, { box: 'inbox' });
  const n = useTick(nextReadyDelay(inbox, now(), tz));
  // The kit moves a bottle to 'openable' by itself; `n` keeps lines such as "Opens in 3 days" fresh between those moments.
  return useMemo(() => (n >= 0 ? bayGroups(inbox, tz) : { ready: [], whenever: [], onTheWay: [] }), [inbox, tz, n]);
}

export interface BayNews { fresh: Map<string, 'arrived' | 'turned'>; said: string }
/** What just happened on the water, for a second or so each. Nothing on the first look. */
export function useBayNews(groups: BayGroups, ready: boolean, name: string, onNews: (kind: 'arrived' | 'turned') => void): BayNews {
  const before = useRef<Map<string, BayPlace> | null>(null);
  const [news, setNews] = useState<BayNews>({ fresh: new Map(), said: '' });
  const tell = useRef(onNews);
  useEffect(() => {
    tell.current = onNews;
  });
  useEffect(() => {
    if (!ready) return;
    const places = placesOf(groups);
    const last = before.current;
    before.current = places;
    if (!last) return;
    const { arrived, turned } = bayChanges(last, places);
    if (!arrived.length && !turned.length) return;
    const fresh = new Map([...arrived.map((id) => [id, 'arrived'] as const), ...turned.map((id) => [id, 'turned'] as const)]);
    setNews({ fresh, said: turned.length ? 'A bottle is ready to open.' : `A bottle arrived from ${name}.` });
    tell.current(turned.length ? 'turned' : 'arrived');
  }, [groups, ready, name]);
  return news;
}

/** Clears my inbox items for bottles I can see, including items that land while I am looking. */
export function useSeenNotices(ids: string[], o: { whenFrom?: string; today?: LocalDay } = {}): void {
  const { items } = useInbox();
  const { whenFrom, today } = o;
  const waiting = useMemo(() => {
    const keys = new Set(items.filter((i) => i.feature === FEATURE && i.key).map((i) => i.key as string));
    return {
      ids: ids.filter((id) => keys.has(noticeKey.fresh(id)) || keys.has(noticeKey.ready(id))),
      // "When" items carry the writer's day, which may not be mine: clear all of theirs.
      when: whenFrom ? [...keys].filter((k) => k.startsWith(`${FEATURE}:when:${whenFrom}:`)) : [],
    };
  }, [items, ids, whenFrom]);
  useEffect(() => {
    if (waiting.ids.length) clearNotices(waiting.ids);
    for (const k of waiting.when) quietly(notify.clear(k));
  }, [waiting, today]);
}

/** My private filing: note id → when I removed it from my tin. */
export function useRemoved(): Map<string, number> {
  const { docs } = useCollection<Partial<LetterMark>>(MARKS);
  return useMemo(() => new Map(docs.flatMap((d) => (typeof d.data?.removedAt === 'number' ? [[d.id, d.data.removedAt] as const] : []))), [docs]);
}
export function useKeptIds(): Set<string> {
  const kept = useKeepsakes(KEPT);
  return useMemo(() => new Set(kept.filter((k) => k.source.module === FEATURE && k.source.kind === 'note').map((k) => k.source.id)), [kept]);
}
const KEPT = { kinds: ['letter' as const], includeHidden: true };

/** Every letter I have opened and not removed, newest opened first. */
export function useOpenedLetters(): Bottle[] {
  const opened = useEnvelopes<BottleBody>(NOTES, { box: 'opened' });
  const removed = useRemoved();
  return useMemo(
    () => noDrops(opened).filter((e) => !e.mine && !removed.has(e.id)).sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0)),
    [opened, removed],
  );
}
/** Also the removed ones, for the drawer in settings. */
export function useAllOpened(): Bottle[] {
  const opened = useEnvelopes<BottleBody>(NOTES, { box: 'opened' });
  return useMemo(() => noDrops(opened).filter((e) => !e.mine), [opened]);
}

export interface DraftRow { id: string; data: BottleDraft }
export function useDrafts(): DraftRow[] {
  const { docs } = useCollection<BottleDraft>(DRAFTS);
  return useMemo(() => docs
    .filter((d) => d.data && !d.data.cap && (hasInk(d.data.text) || d.data.photo))
    .map((d) => ({ id: d.id, data: d.data })).sort((a, b) => (b.data.touchedAt ?? 0) - (a.data.touchedAt ?? 0)), [docs]);
}

export function useCapsules(): { capsules: CapsuleRow[]; all: CapsuleRow[]; loading: boolean } {
  const { docs, loading } = useCollection<Capsule>(CAPSULES);
  return useMemo(() => {
    const all = docs.filter((d) => d.data?.v === 1).map((d) => ({ ...d.data, opened: d.data.opened ?? {}, id: d.id }));
    return { all, capsules: all.filter((c) => c.deletedAt == null), loading };
  }, [docs, loading]);
}
export function useCapsule(id: string): { capsule: CapsuleRow | undefined; loading: boolean } {
  const { data, loading } = useDoc<Capsule>(CAPSULES, id);
  return useMemo(() => ({ capsule: data?.v === 1 && data.deletedAt == null ? { ...data, opened: data.opened ?? {}, id } : undefined, loading }), [data, loading, id]);
}

/** Ids of the replies I sent and received, by the letter they answer. */
export function useReplies(noteId: string, sent: Bottle[]): { mine?: string; theirs?: string } {
  const inbox = useEnvelopes<BottleBody>(NOTES, { box: 'inbox' });
  const opened = useEnvelopes<BottleBody>(NOTES, { box: 'opened' });
  return useMemo(() => ({
    mine: sent.find((e) => metaOf(e).re === noteId)?.id,
    theirs: [...inbox, ...opened].find((e) => !e.mine && metaOf(e).re === noteId)?.id,
  }), [sent, inbox, opened, noteId]);
}

export const useDates = (): KeyDate[] => useKeyDates();

let tidied = 0;
/** My phone's part in telling my partner that something is ready. Used by the app and by the home card. */
export function useNoticeRunner(us: Us, sent: Bottle[], capsules: CapsuleRow[]): void {
  const n = useTick();
  const { partner, theirTz, myTz } = us;
  useEffect(() => {
    if (!partner) return;
    quietly(runReadyNotices(sent, theirTz ?? myTz));
    quietly(runCapsuleNotices(capsules));
    if (now() - tidied > DAY) {
      tidied = now();
      quietly(tidyNotices());
    }
  }, [partner, theirTz, myTz, sent, capsules, n]);
}
