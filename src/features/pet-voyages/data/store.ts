// Reading: collections, my marks and the small derived lists the screens are built from.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { db, now, useCollection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { settings, useMySetting } from '@/core/services';
import { useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { VOYAGE } from '../logic/config';
import { berthOf, monthColl, prevMonth, utcMonth, voyageColl } from '../logic/boarding';
import { crewIds } from '../logic/phase';
import type { Berth, DockDoc, MemberId, ReplyDoc, ReplyView, StoryPace, UnpackedMarks, Voyage, VoyageDoc, VoyageId } from '../types';

export const DOCK = 'pet-voyages.dock';
export const DOCK_ID = 'now';
export const REPLIES = 'pet-voyages.replies';
const UNPACKED = 'pet-voyages.unpacked';
const PACE = 'pet-voyages.storyPace';
const TELL = 'pet-voyages.tellPartner';

// ---- time --------------------------------------------------------------------------------------------------

/** Server time, refreshed every `stepMs` and exactly at `wakeAt`. Never counts on its own. */
export function useNow(stepMs: number, wakeAt?: number): number {
  const [at, setAt] = useState(now);
  useEffect(() => {
    const untilWake = wakeAt === undefined ? Infinity : wakeAt - now();
    const wait = untilWake > 0 ? Math.min(stepMs, untilWake + 20) : stepMs;
    const timer = setTimeout(() => setAt(now()), wait);
    const onShow = (): void => { if (document.visibilityState === 'visible') setAt(now()); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onShow); };
  }, [stepMs, wakeAt, at]);
  return at;
}

// ---- voyages -----------------------------------------------------------------------------------------------

const toVoyages = (docs: readonly Doc<VoyageDoc>[]): Voyage[] =>
  docs.filter((d) => d.data?.v === 1 && d.data.crew).map((d) => ({ id: d.id, data: d.data }));
export const newestFirst = (a: Voyage, b: Voyage): number => b.data.departedAt - a.data.departedAt || (a.id < b.id ? 1 : -1);

/** Several month collections at once; the list keeps its identity until something in it changes. */
export function useMonths(months: readonly string[]): { voyages: Voyage[]; countOf: Record<string, number>; loading: boolean } {
  const key = months.join(',');
  const cache = useRef<{ key: string; lists: Doc<VoyageDoc>[][]; loading: boolean } | null>(null);
  const [loaded, setLoaded] = useState<string>('');
  const subscribe = useCallback((cb: () => void) => {
    const offs = key.split(',').map((m) => db.subscribe(monthColl(m), cb));
    return () => offs.forEach((off) => off());
  }, [key]);
  const read = useCallback(() => {
    const names = key.split(',').map(monthColl);
    const lists = names.map((n) => db.list<VoyageDoc>(n));
    const loading = names.some((n) => db.isLoading(n));
    const prev = cache.current;
    if (prev && prev.key === key && prev.loading === loading && prev.lists.every((l, i) => l === lists[i])) return prev;
    return (cache.current = { key, lists, loading });
  }, [key]);
  useEffect(() => {
    let live = true;
    void Promise.all(key.split(',').map((m) => db.load(monthColl(m)))).finally(() => { if (live) setLoaded(key); });
    return () => { live = false; };
  }, [key]);
  const state = useSyncExternalStore(subscribe, read, read);
  return useMemo(() => {
    const lists = state.lists.map(toVoyages);
    const countOf = Object.fromEntries(key.split(',').map((m, i) => [m, lists[i]?.length ?? 0]));
    return { voyages: lists.flat().sort(newestFirst), countOf, loading: state.loading || loaded !== key };
  }, [state, key, loaded]);
}

/** Voyages of this month and the one before: everything that can still be away, and most open questions. */
export function useRecentVoyages(): { voyages: Voyage[]; loading: boolean } {
  const month = utcMonth(useNow(60_000));
  return useMonths(useMemo(() => [month, prevMonth(month)], [month]));
}

export function useVoyage(id: VoyageId): { voyage: VoyageDoc | null; loading: boolean } {
  const { data, loading } = useDoc<VoyageDoc>(voyageColl(id), id);
  return { voyage: data?.v === 1 && data.crew ? data : null, loading };
}

export function useDock(): { dock: DockDoc | null; loading: boolean } {
  const { data, loading } = useDoc<DockDoc>(DOCK, DOCK_ID);
  return { dock: data ?? null, loading };
}
/** Both berths as they stand at `at`; null = free. */
export function useBerths(at: number): { mine: Berth | null; theirs: Berth | null } {
  const { dock } = useDock();
  const me = useMe()?.id;
  const partner = usePartner()?.id;
  return useMemo(() => ({ mine: berthOf(dock, me, at), theirs: berthOf(dock, partner, at) }), [dock, me, partner, at]);
}

// ---- replies -----------------------------------------------------------------------------------------------

/** '<YYYY-MM>.<unique>.<member>' -> the voyage id. Works while the reply itself is still sealed. */
const voyageOfReply = (docId: string): VoyageId => docId.split('.').slice(0, 2).join('.');

function toReply(d: Doc<ReplyDoc>): ReplyView {
  const view: ReplyView = { memberId: d.createdBy, createdAt: d.createdAt, locked: d.locked || !d.data };
  if (!view.locked) Object.assign(view, { replyId: d.data.replyId, line: d.data.line, auto: d.data.auto === true });
  return view;
}
export function repliesOf(id: VoyageId): ReplyView[] {
  return db.list<ReplyDoc>(REPLIES).filter((d) => voyageOfReply(d.id) === id).map(toReply);
}

export type ReplyMap = ReadonlyMap<VoyageId, ReplyView[]>;
const NO_REPLIES: ReplyView[] = [];
export function useReplyMap(): { map: ReplyMap; loading: boolean } {
  const { docs, loading } = useCollection<ReplyDoc>(REPLIES);
  const map = useMemo(() => {
    const out = new Map<VoyageId, ReplyView[]>();
    for (const d of docs) {
      const id = voyageOfReply(d.id);
      out.set(id, [...(out.get(id) ?? []), toReply(d)]);
    }
    return out;
  }, [docs]);
  return { map, loading };
}
export function useReplies(id: VoyageId): { replies: ReplyView[]; loading: boolean } {
  const { map, loading } = useReplyMap();
  return { replies: map.get(id) ?? NO_REPLIES, loading };
}

// ---- my own settings -----------------------------------------------------------------------------------------

const NO_MARKS: UnpackedMarks = {};
/** Where `useMySetting` keeps its documents (docs/api/services.md, "Documents"). */
const MY_SETTINGS = 'core.mysettings';
/** Whose marks have been read since the app opened. */
let marksReadFor: MemberId | undefined;
/**
 * The trips I have unpacked. A missing mark means "not unpacked" only once `ready` is true: right after the app opens
 * the voyage can be here before my settings are, and a told trip must not start over because of that.
 */
export function useUnpacked(): { marks: UnpackedMarks; ready: boolean } {
  const [marks] = useMySetting<UnpackedMarks>(UNPACKED, NO_MARKS);
  const me = useMe()?.id;
  const [ready, setReady] = useState(me !== undefined && marksReadFor === me);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void db.load(MY_SETTINGS).finally(() => { marksReadFor = me; if (live) setReady(true); });
    return () => { live = false; };
  }, [ready, me]);
  return useMemo(() => ({ marks, ready }), [marks, ready]);
}
export async function markUnpacked(id: VoyageId): Promise<void> {
  await db.load(MY_SETTINGS); // or the marks of earlier trips would be overwritten
  const marks = settings.getMine<UnpackedMarks>(UNPACKED, NO_MARKS);
  if (marks[id]) return;
  // voyage ids sort by the time they were made, so the newest are the last ones
  const ids = [...Object.keys(marks), id].sort().slice(-VOYAGE.unpackedKeep);
  await settings.setMine(UNPACKED, Object.fromEntries(ids.map((k) => [k, 1])));
}
export const useStoryPace = (): [StoryPace, (v: StoryPace) => Promise<void>] => useMySetting<StoryPace>(PACE, 'beats');
export const useTellPartner = (): [boolean, (v: boolean) => Promise<void>] => useMySetting<boolean>(TELL, true);

// ---- the lists on the Lookout and the widget ----------------------------------------------------------------

export interface MyVoyages { away: Voyage | null; toUnpack: Voyage[]; toAnswer: Voyage[]; partnerAway: Voyage | null }

export function sortMine(
  voyages: readonly Voyage[], replies: ReplyMap, marks: UnpackedMarks, me: MemberId | undefined, partner: MemberId | undefined, at: number,
): MyVoyages {
  const out: MyVoyages = { away: null, toUnpack: [], toAnswer: [], partnerAway: null };
  if (!me) return out;
  for (const v of voyages) {
    const crew = crewIds(v.data);
    const back = at >= v.data.returnsAt;
    if (!crew.includes(me)) {
      if (!back && partner && crew.includes(partner)) out.partnerAway ??= v;
      continue;
    }
    if (!back) { out.away ??= v; continue; }
    if (replies.get(v.id)?.some((r) => r.memberId === me)) continue;
    (marks[v.id] && v.data.story ? out.toAnswer : out.toUnpack).push(v);
  }
  return out;
}

export function useMyVoyages(at: number): MyVoyages & { loading: boolean; voyages: Voyage[]; replies: ReplyMap } {
  const { voyages, loading } = useRecentVoyages();
  const { map, loading: repliesLoading } = useReplyMap();
  const { marks, ready } = useUnpacked();
  const me = useMe()?.id;
  const partner = usePartner()?.id;
  return useMemo(() => {
    const lists = sortMine(voyages, map, marks, me, partner, at);
    return { ...lists, toUnpack: ready ? lists.toUnpack : [], voyages, replies: map, loading: loading || repliesLoading || !ready };
  }, [voyages, map, marks, ready, me, partner, at, loading, repliesLoading]);
}

// ---- otters ---------------------------------------------------------------------------------------------------

export type Named = Pick<OtterProfile, 'name' | 'pronouns'>;
const THEY = { subject: 'they', object: 'them', possessive: 'their', plural: true };
const nobody = (name: string): Named => ({ name, pronouns: THEY });

export interface Otters {
  mine: OtterProfile | undefined;
  theirs: OtterProfile | undefined;
  /** always something a sentence can use, also before a first otter is saved */
  named: (id: MemberId | undefined) => Named;
  /** the human's name */
  human: (id: MemberId | undefined) => string;
}
export function useOtters(): Otters {
  const mine = useMyOtter();
  const theirs = usePartnerOtter();
  const me = useMe();
  const partner = usePartner();
  return useMemo(() => ({
    mine, theirs,
    named: (id) => {
      if (id !== undefined && id === me?.id) return mine ?? nobody('Your otter');
      if (id !== undefined && id === partner?.id) return theirs ?? nobody(`${partner.name}'s otter`);
      return nobody('An otter');
    },
    human: (id) => (id === me?.id ? me?.name : id === partner?.id ? partner?.name : undefined) ?? 'Someone',
  }), [mine, theirs, me, partner]);
}
