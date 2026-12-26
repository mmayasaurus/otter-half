// Hooks and actions over the document SDK. Partner-visible writes are never made here directly: they come out of
// the planners in share.ts and are executed as one batch.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { db, newId, now, useCollection, useDoc, useMe } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';
import { day, notify, settings, useMySetting, useToday } from '@/core/services';
import type { InboxItem } from '@/core/services';
import { link } from '@/core/nav';
import { COVE } from '@/kits/pet-cove-kit';
import type { CareResult } from '@/kits/pet-cove-kit';
import { logFluff, markGentleDay, publishSky, undoFluff } from './bridge';
import { INTENT_BY_ID } from './content/intents';
import { STATES } from './content/states';
import { cleanCustomWord } from './content/words';
import { addMonths, monthOf, monthsBetween } from './days';
import { clearDraft } from './draft';
import type { Draft } from './draft';
import { isRough, padToState } from './pad';
import {
  COLL, answerKey, dueForPrune, keepPrivate, planDelete, planSetShare, planTakeDown, reactKey, reconcile, shareKey,
} from './share';
import type { ShareNext } from './share';
import { replyTarget } from './replies';
import { NOTHING_SEEN, markSeen } from './seen';
import type { Seen } from './seen';
import { SKY_TTL_MS, liveSky } from './sky';
import { reactionId, trayFor } from './tray';
import { LIMITS } from './types';
import type { Entry, EntryRow, MemberId, Reaction, ReactionKind, ReactionRow, ReplyKind, SharedEntry, SharedRow, Sky } from './types';

export const ID = 'pet-checkin';
export interface Who { me: Member; partner: Member | null }

// ---- reading ----------------------------------------------------------------------------------------------------

const KINDS: readonly ReactionKind[] = ['gesture', 'line', 'ask', 'offer'];
const isState = (v: unknown): boolean => typeof v === 'string' && Object.prototype.hasOwnProperty.call(STATES, v);

// Rows are derived once per list identity, so memoised screens stay quiet when nothing changed.
const cache = new WeakMap<object, unknown[]>();
function rowsOf<T, R>(docs: readonly Doc<T>[], make: (doc: Doc<T>) => R | null): R[] {
  const hit = cache.get(docs);
  if (hit) return hit as R[];
  const rows: R[] = [];
  for (const doc of docs) {
    const row = make(doc);
    if (row) rows.push(row);
  }
  cache.set(docs, rows);
  return rows;
}
const newestFirst = <T extends { at: number; id: string }>(rows: T[]): T[] => rows.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));

const toEntry = (d: Doc<Entry>): EntryRow | null =>
  d.data && isState(d.data.state) && typeof d.data.at === 'number' ? { ...d.data, tags: d.data.tags ?? [], id: d.id } : null;
/** `by` is taken from the document's author, never from its body. */
const toShared = (d: Doc<SharedEntry>): SharedRow | null =>
  d.data && isState(d.data.state) && typeof d.data.at === 'number' ? { ...d.data, by: d.createdBy, tags: d.data.tags ?? [], id: d.id } : null;
const toReaction = (d: Doc<Reaction>): ReactionRow | null =>
  d.data && typeof d.data.entryId === 'string' && KINDS.includes(d.data.kind) ? { ...d.data, from: d.createdBy, id: d.id } : null;

const listEntries = (month: string): EntryRow[] => rowsOf(db.list<Entry>(COLL.entries(month)), toEntry);
const listShared = (): SharedRow[] => rowsOf(db.list<SharedEntry>(COLL.shared), toShared);
const listReactions = (): ReactionRow[] => rowsOf(db.list<Reaction>(COLL.reactions), toReaction);

/** The current month and the two before it: today, the sky, retention and insights all fit inside. */
export const recentMonths = (today: string): [string, string, string] => {
  const m = monthOf(today);
  return [m, addMonths(m, -1), addMonths(m, -2)];
};

/** My entries of the three recent months, newest first. */
export function useMyEntries(): { entries: EntryRow[]; loading: boolean } {
  const [a, b, c] = recentMonths(useToday());
  const A = useCollection<Entry>(COLL.entries(a));
  const B = useCollection<Entry>(COLL.entries(b));
  const C = useCollection<Entry>(COLL.entries(c));
  const entries = useMemo(
    () => newestFirst([...rowsOf(A.docs, toEntry), ...rowsOf(B.docs, toEntry), ...rowsOf(C.docs, toEntry)]),
    [A.docs, B.docs, C.docs],
  );
  return { entries, loading: A.loading };
}

/** My entries of one month, newest first. */
export function useMonthEntries(month: string): { entries: EntryRow[]; loading: boolean } {
  const { docs, loading } = useCollection<Entry>(COLL.entries(month));
  return { entries: useMemo(() => newestFirst([...rowsOf(docs, toEntry)]), [docs]), loading };
}

/**
 * One entry of mine. Looks in the recent months and in `hint`; an old entry opened from a bare link is found by
 * walking back month by month to the day I joined.
 */
export function useMyEntry(id: string, hint?: string | null): { entry: EntryRow | undefined; loading: boolean } {
  const me = useMe();
  const { entries, loading } = useMyEntries();
  const today = useToday();
  const [found, setFound] = useState<string | null>(null);
  const month = found ?? (hint && /^\d{4}-\d{2}$/.test(hint) ? hint : monthOf(today));
  const old = useMonthEntries(month);
  const entry = entries.find((e) => e.id === id) ?? old.entries.find((e) => e.id === id);
  const lost = !loading && !old.loading && !entry;
  const joined = monthOf(day.key(me.joinedAt));
  useEffect(() => {
    if (!lost || found) return undefined;
    let alive = true;
    void (async () => {
      for (let m = addMonths(monthOf(today), -3); m >= joined && alive; m = addMonths(m, -1)) {
        await quiet(db.load(COLL.entries(m)));
        if (alive && db.get(COLL.entries(m), id)) return setFound(m);
      }
      return undefined;
    })();
    return () => {
      alive = false;
    };
  }, [lost, found, id, joined, today]);
  return { entry, loading: !entry && (loading || old.loading) };
}

export function useShared(): { shared: SharedRow[]; loading: boolean } {
  const { docs, loading } = useCollection<SharedEntry>(COLL.shared);
  return { shared: useMemo(() => newestFirst([...rowsOf(docs, toShared)]), [docs]), loading };
}
export function useReactions(): ReactionRow[] {
  const { docs } = useCollection<Reaction>(COLL.reactions);
  return useMemo(() => [...rowsOf(docs, toReaction)].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)), [docs]);
}

/** Re-renders once `at` has passed (and when the app comes back to the front). */
export function useWakeAt(at: number | undefined): void {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!at) return undefined;
    const wake = (): void => bump((n) => n + 1);
    const wait = at - now();
    const timer = wait > 0 ? setTimeout(wake, Math.min(wait + 30, 2 ** 31 - 1)) : undefined;
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [at]);
}

/** Somebody's sky while it lasts, otherwise null. "No sky" and "sky ended" look the same, on purpose. */
export function useSkyOf(memberId: MemberId | undefined): Sky | null {
  const { data } = useDoc<Sky>(COLL.sky, memberId ?? null);
  useWakeAt(data?.until);
  const sky = liveSky(data, now());
  return sky && isState(sky.state) ? sky : null;
}

// ---- markers and settings -----------------------------------------------------------------------------------------

const SEEN = `${ID}.seen`;
/** The last week whose gentle summary I have put away. */
export const useWeeklySeen = (): [string, (v: string) => Promise<void>] => useMySetting(`${ID}.weeklySeen`, '');
const sayNoMore = (error: unknown): void => console.warn(`[${ID}]`, error);

type SeenNews = { shareId: string } | { entryId: string; at: number };
/** Private to me. My partner never learns what I have opened. */
export function useSeen(): [Seen, (news: SeenNews) => void] {
  const [seen, set] = useMySetting<Seen>(SEEN, NOTHING_SEEN);
  const mark = useCallback((news: SeenNews) => {
    const cur = settings.getMine<Seen>(SEEN, NOTHING_SEEN);
    const next = 'entryId' in news ? markSeen(cur, news.entryId, news.at, now()) : news.shareId === cur.shareId ? cur : { ...cur, shareId: news.shareId };
    if (next !== cur) void set(next).catch(sayNoMore);
  }, [set]);
  return [seen, mark];
}
export const useListPad = (): [boolean, (v: boolean) => Promise<void>] => useMySetting(`${ID}.listPad`, false);
export const useRoughStartsPrivate = (): [boolean, (v: boolean) => Promise<void>] => useMySetting(`${ID}.roughStartsPrivate`, true);

// ---- executing plans ----------------------------------------------------------------------------------------------

const BATCH = 100;
async function quiet(work: Promise<unknown>): Promise<void> {
  try {
    await work;
  } catch (error) {
    sayNoMore(error);
  }
}
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function runOps(plan: readonly BatchOp[]): Promise<void> {
  const ops = keepPrivate(plan);
  for (let i = 0; i < ops.length; i += BATCH) await db.batch(ops.slice(i, i + BATCH));
}
const patchEntry = (on: string, id: string, patch: Record<string, Json>): Promise<void> => runOps([{ op: 'merge', coll: COLL.entries(on), id, patch }]);
async function execute(plan: { ops: BatchOp[]; clear: string[]; sky?: Sky | null }): Promise<void> {
  if (plan.ops.length) await runOps(plan.ops);
  for (const key of new Set(plan.clear)) void quiet(notify.clear(key));
  if ('sky' in plan) void publishSky(plan.sky?.state ?? null);
}

/** Everything a planner looks at. The screens have loaded it already; a cold start gets a short moment, no more. */
async function loadAll(maxWaitMs: number): Promise<void> {
  const colls = [...recentMonths(day.today()).map((m) => COLL.entries(m)), COLL.shared, COLL.reactions, COLL.sky];
  await Promise.race([Promise.all(colls.map((c) => quiet(db.load(c)))), sleep(maxWaitMs)]);
}
const COLD_START_MS = 600;
/** True only when this phone holds everything the server has in these collections. */
async function current(colls: readonly string[]): Promise<boolean> {
  try {
    return (await Promise.all(colls.map((c) => db.refresh(c)))).every(Boolean);
  } catch (error) {
    sayNoMore(error);
    return false;
  }
}

function snapshot(me: Member): { myRecent: EntryRow[]; reactions: ReactionRow[]; now: number; me: MemberId; currentSky: Sky | null } {
  const at = now();
  return {
    myRecent: recentMonths(day.today()).slice(0, 2).flatMap(listEntries).filter((e) => e.at > at - SKY_TTL_MS),
    reactions: listReactions(),
    now: at,
    me: me.id,
    currentSky: db.get<Sky>(COLL.sky, me.id)?.data ?? null,
  };
}
/** The freshest copy of an entry this phone has (the caller may hold a row from the previous render). */
const fresh = (row: EntryRow): EntryRow | undefined => listEntries(monthOf(row.day)).find((e) => e.id === row.id);

// ---- care log outcomes --------------------------------------------------------------------------------------------

export type CareOutcome = { status: 'pending' } | { status: 'done'; result: CareResult } | { status: 'later' };
const outcomes = new Map<string, CareOutcome>();
const watchers = new Set<() => void>();
function setOutcome(entryId: string, outcome: CareOutcome): void {
  outcomes.set(entryId, outcome);
  watchers.forEach((fn) => fn());
}
const watchOutcomes = (fn: () => void): (() => void) => {
  watchers.add(fn);
  return () => {
    watchers.delete(fn);
  };
};
/** In memory only: after a reload there is nothing left to celebrate, so this is undefined. */
export const useCareOutcome = (entryId: string): CareOutcome | undefined =>
  useSyncExternalStore(watchOutcomes, () => outcomes.get(entryId), () => undefined);

const inFlight = new Set<string>();
async function logFor({ id: entryId, day: on, item }: Pick<EntryRow, 'id' | 'day' | 'item'>): Promise<void> {
  if (inFlight.has(entryId)) return;
  inFlight.add(entryId);
  const coll = COLL.entries(on);
  try {
    const result = await logFluff(entryId, item);
    if (!db.get(coll, entryId)) {
      await undoFluff(result.entry.id); // deleted while the log call was on its way
      return;
    }
    await patchEntry(on, entryId, { careId: result.entry.id });
    setOutcome(entryId, { status: 'done', result });
  } catch (error) {
    sayNoMore(error);
    setOutcome(entryId, { status: 'later' });
  } finally {
    inFlight.delete(entryId);
  }
}

const RETRY_AFTER_MS = 15_000;
const RETRY_LOCK_MS = 120_000;
/** Which of my entries still owe a care log call, and which are too old to be logged late (spec 4.7). Pure. */
export function careRetryPlan(entries: readonly EntryRow[], today: string, at: number): { retry: EntryRow[]; skip: EntryRow[] } {
  const open = entries.filter((e) => !e.careId);
  return {
    retry: open.filter((e) => e.day === today && e.at < at - RETRY_AFTER_MS && !(e.careTry && at - e.careTry < RETRY_LOCK_MS)),
    skip: open.filter((e) => e.day < today),
  };
}
export async function retryCare(): Promise<void> {
  const today = day.today();
  const { retry, skip } = careRetryPlan(recentMonths(today).flatMap(listEntries), today, now());
  if (skip.length) await runOps(skip.map((e) => ({ op: 'merge', coll: COLL.entries(e.day), id: e.id, patch: { careId: 'skipped' } })));
  for (const e of retry) {
    if (inFlight.has(e.id)) continue;
    if (!db.get(COLL.entries(e.day), e.id)) continue; // deleted while an earlier one was being logged
    await patchEntry(e.day, e.id, { careTry: now() });
    await logFor(e);
  }
}

// ---- actions ------------------------------------------------------------------------------------------------------

const SHARE_NOTES_PER_DAY = 3;
/** At most three "shared a Fluff-Up" items a day; later ones arrive without a word. */
async function tellShared({ me, partner }: Who, entry: EntryRow): Promise<void> {
  if (!partner) return;
  const today = day.today();
  const sent = settings.getMine<{ day: string; n: number }>(`${ID}.shareNotes`, { day: '', n: 0 });
  const n = sent.day === today ? sent.n : 0;
  if (n >= SHARE_NOTES_PER_DAY) return;
  await settings.setMine(`${ID}.shareNotes`, { day: today, n: n + 1 });
  await notify.partner({
    feature: ID, kind: 'info', title: `${me.name} shared a Fluff-Up`, link: link(ID, `/entry/${entry.id}`), key: shareKey(entry.id),
    ...(entry.wish === 'space' ? { body: 'No reply needed.' } : {}),
  });
}

export const todayCount = (entries: readonly EntryRow[], today: string): number => entries.filter((e) => e.day === today).length;

/** Saves the draft. Resolves with the new entry's id, or null when today already holds twelve. */
export async function saveEntry(who: Who, draft: Draft, item?: string): Promise<string | null> {
  const state = padToState(draft.x, draft.y);
  if (!state) return null;
  await loadAll(COLD_START_MS);
  const today = day.today();
  if (todayCount(listEntries(monthOf(today)), today) >= LIMITS.perDay) return null;

  const word = draft.wordCustom ? cleanCustomWord(draft.word ?? '') : draft.word;
  const note = draft.note.trim().slice(0, LIMITS.note);
  const row: EntryRow = {
    id: newId(), v: 1, day: today, at: now(), x: draft.x, y: draft.y, state, share: 'me',
    tags: [...new Set(draft.tags)].sort().slice(0, LIMITS.tags),
    ...(word ? { word, ...(draft.wordCustom ? { wordCustom: true } : {}) } : {}),
    ...(note ? { note } : {}),
    ...(draft.intent && INTENT_BY_ID[draft.intent] && !todayCount(listEntries(monthOf(today)), today) ? { intent: draft.intent } : {}),
    ...(item ? { item } : {}),
  };
  const share = who.partner ? draft.share : 'me';
  const plan = planSetShare({
    ...snapshot(who.me), entry: row, create: true,
    next: { share, wish: draft.wish, oneThing: draft.oneThing.slice(0, LIMITS.oneThing), includeNote: draft.includeNote },
  });
  setOutcome(row.id, { status: 'pending' });
  await execute(plan);
  void clearDraft();
  if (isRough(state)) await markGentleDay(); // before the care log, so this very check-in counts as a gentle one
  void logFor(row);
  if (plan.notify) void quiet(tellShared(who, plan.entry));
  return row.id;
}

/** The celebration has been seen: coming back to the screen does not repeat it. */
export function forgetOutcome(entryId: string): void {
  if (outcomes.delete(entryId)) watchers.forEach((fn) => fn());
}

/** Turn the dial, change the chip, or edit the words: one call, one batch, applied at once. */
export async function setShare(who: Who, entry: EntryRow, next: ShareNext): Promise<void> {
  const row = fresh(entry);
  if (!row) return;
  const plan = planSetShare({ ...snapshot(who.me), entry: row, next });
  await execute(plan);
  if (plan.notify) void quiet(tellShared(who, plan.entry));
}
export const takeBack = (who: Who, entry: EntryRow): Promise<void> => setShare(who, entry, { share: 'me' });

/** For "From me": the shared copy may belong to a month this phone has not opened yet. */
export async function takeBackShared(who: Who, shared: SharedRow): Promise<void> {
  const month = monthOf(shared.day);
  await quiet(db.load(COLL.entries(month)));
  const entry = listEntries(month).find((e) => e.id === shared.id);
  if (entry?.share === 'full') return takeBack(who, entry);
  // The copy outlived its entry: remove what my partner can see, which is all this button promises.
  const ops: BatchOp[] = [{ op: 'del', coll: COLL.shared, id: shared.id }];
  for (const r of listReactions()) if (r.entryId === shared.id) ops.push({ op: 'del', coll: COLL.reactions, id: r.id });
  return execute({ ops, clear: [shareKey(shared.id), reactKey(shared.id), answerKey(shared.id)] });
}

export async function deleteEntry(who: Who, entry: EntryRow): Promise<void> {
  const row = fresh(entry);
  if (!row) return;
  await execute(planDelete({ ...snapshot(who.me), entry: row }));
  outcomes.delete(entry.id);
}

export const undoUntil = (entry: Pick<Entry, 'at'>): number => entry.at + COVE.undoMs;
/** Within ten minutes: the Warmth goes back and the entry goes with it. */
export async function undoEntry(who: Who, entry: EntryRow): Promise<void> {
  const careId = fresh(entry)?.careId;
  if (careId && careId !== 'skipped') await quiet(undoFluff(careId));
  await deleteEntry(who, entry);
}

const planDown = (me: Member) => {
  const { myRecent, reactions, now: at, currentSky } = snapshot(me);
  return planTakeDown({ myRecent, reactions, now: at, me: me.id, currentSky });
};
/** How many full shares "Take it down" would also take back. */
export const fullBehindSky = (who: Who): number => planDown(who.me).fullCount;
export const takeDownSky = (who: Who): Promise<void> => execute(planDown(who.me));

/** Every month since I joined. Needs a connection, so that nothing is left behind on the server. */
export async function deleteAll(who: Who): Promise<number> {
  const months = monthsBetween(monthOf(day.key(who.me.joinedAt)), monthOf(day.today()));
  const mine = <T,>(docs: readonly Doc<T>[]): Doc<T>[] => docs.filter((d) => d.createdBy === who.me.id);
  const ops: BatchOp[] = [];
  let count = 0;
  if (!(await current([COLL.shared, COLL.reactions, ...months.map((m) => COLL.entries(m))]))) throw new Error('not everything could be read');
  const shared = db.list<SharedEntry>(COLL.shared);
  const reactions = db.list<Reaction>(COLL.reactions);
  const myShared = new Set(mine(shared).map((d) => d.id));
  const clear: string[] = [];
  for (const id of myShared) {
    ops.push({ op: 'del', coll: COLL.shared, id });
    clear.push(shareKey(id), reactKey(id), answerKey(id));
  }
  for (const r of reactions) if (myShared.has(r.data?.entryId)) ops.push({ op: 'del', coll: COLL.reactions, id: r.id });
  ops.push({ op: 'del', coll: COLL.sky, id: who.me.id });
  for (const month of months) {
    for (const d of mine(db.list<Entry>(COLL.entries(month)))) {
      ops.push({ op: 'del', coll: COLL.entries(month), id: d.id });
      count++;
    }
  }
  await execute({ ops, clear, sky: null });
  await clearDraft();
  outcomes.clear();
  return count;
}

// ---- reactions ----------------------------------------------------------------------------------------------------

export interface Outgoing { kind: ReactionKind; gesture?: string; contentId?: string; text?: string }

/** Fixed ids: a double tap or a retry lands on the same document. Resolves false when the share is gone. */
export async function sendReaction(who: Who, shared: SharedRow, out: Outgoing): Promise<boolean> {
  if (!db.get(COLL.shared, shared.id)) return false;
  const id = reactionId(shared.id, out.kind, out.gesture);
  const first = !listReactions().some((r) => r.entryId === shared.id && r.from === who.me.id);
  if (out.kind === 'gesture' && db.get(COLL.reactions, id)) return true;
  const text = out.text?.trim().slice(0, LIMITS.lineText);
  const doc: Reaction = {
    v: 1, entryId: shared.id, from: who.me.id, kind: out.kind, at: now(),
    ...(out.gesture ? { gesture: out.gesture } : {}), ...(out.contentId ? { contentId: out.contentId } : {}), ...(text ? { text } : {}),
  };
  // Changing my words leaves the reply alone, also one that is still on its way: it belongs to my partner, and it
  // says which words it answered.
  if (db.get(COLL.reactions, id)) await db.merge(COLL.reactions, id, { ...doc, contentId: doc.contentId ?? null, text: doc.text ?? null });
  else await db.set(COLL.reactions, id, doc as unknown as Json);
  if (first && trayFor(shared, shared.id).notifies) {
    void quiet(notify.partner({
      feature: ID, kind: 'info', title: `${who.me.name} sent something back`, link: link(ID, `/entry/${shared.id}`), key: reactKey(shared.id),
    }));
  }
  return true;
}
export async function takeReactionBack(who: Who, reaction: ReactionRow): Promise<void> {
  await db.del(COLL.reactions, reaction.id);
  if (!listReactions().some((r) => r.entryId === reaction.entryId && r.from === who.me.id)) void quiet(notify.clear(reactKey(reaction.entryId)));
}
export async function replyTo(who: Who, reaction: ReactionRow, kind: ReplyKind, text?: string): Promise<void> {
  if (!db.get(COLL.reactions, reaction.id)) return;
  const words = kind === 'answer' ? text?.trim().slice(0, LIMITS.replyText) : undefined;
  if (kind === 'answer' && !words) return;
  await db.merge(COLL.reactions, reaction.id, { reply: { kind, text: words ?? null, at: now(), ...replyTarget(reaction) } });
  if (kind !== 'answer') return;
  void quiet(notify.partner({
    feature: ID, kind: 'info', title: `${who.me.name} answered your question`, link: link(ID, `/entry/${reaction.entryId}`), key: answerKey(reaction.entryId),
  }));
}
/** I am looking at it now, so my inbox no longer needs to say so. */
export function clearInboxFor(entryId: string, side: 'owner' | 'partner'): void {
  for (const key of side === 'owner' ? [reactKey(entryId)] : [shareKey(entryId), answerKey(entryId)]) void quiet(notify.clear(key));
}

// ---- open-time jobs -----------------------------------------------------------------------------------------------

const SETTLE_MS = 120_000;
/**
 * Runs when the module opens and again after a reconnect. Offline it only tidies my own sky; anything that judges
 * what is missing waits until the server has answered.
 */
export async function openJobs(who: Who, online: boolean, inbox: () => readonly InboxItem[]): Promise<void> {
  await loadAll(online ? 15_000 : COLD_START_MS);
  const me = who.me.id;
  const sky = db.get<Sky>(COLL.sky, me)?.data;
  if (sky && !liveSky(sky, now())) await execute({ ops: [{ op: 'del', coll: COLL.sky, id: me }], clear: [], sky: null });
  await retryCare();

  // "It is not here" must mean "it does not exist": without a current copy of everything, nothing is judged today.
  if (!online || !(await current([...recentMonths(day.today()).map((m) => COLL.entries(m)), COLL.shared, COLL.reactions]))) return;

  // 60 days on, a shared copy drifts back to being just mine.
  for (const old of dueForPrune(listShared(), day.today(), me)) {
    const month = monthOf(old.day);
    if (!(await current([COLL.entries(month)]))) continue;
    const entry = listEntries(month).find((e) => e.id === old.id);
    if (entry?.share === 'full') await execute(planSetShare({ ...snapshot(who.me), entry, next: { share: 'me' } }));
    else await takeBackShared(who, old);
  }

  const at = now();
  const months = recentMonths(day.today());
  const settling = new Set<string>();
  for (const coll of [...months.map((m) => COLL.entries(m)), COLL.shared]) {
    for (const doc of db.list(coll)) if (doc.pending || at - doc.updatedAt < SETTLE_MS) settling.add(doc.id);
  }
  await execute(reconcile({
    me, myEntries: months.flatMap(listEntries), loadedMonths: months, shared: listShared(), reactions: listReactions(), now: at,
    graceMs: SETTLE_MS, settling,
  }));
  // A reply that met a reaction already taken back leaves a stub holding nothing but the reply.
  const stubs = db.list<Partial<Reaction>>(COLL.reactions).filter((d) => d.data && d.data.entryId === undefined && !d.pending && at - d.updatedAt > SETTLE_MS);
  if (stubs.length) await runOps(stubs.map((d) => ({ op: 'del', coll: COLL.reactions, id: d.id })));

  await tidyInbox(inbox());
}

/** An inbox item about a share that no longer exists says nothing useful to anyone. */
async function tidyInbox(items: readonly InboxItem[]): Promise<void> {
  const shared = new Set(listShared().map((s) => s.id));
  for (const item of items) {
    const entryId = item.feature === ID ? item.key?.match(/^pet-checkin:(?:share|react|answer):(.+)$/)?.[1] : undefined;
    if (item.key && entryId && !shared.has(entryId) && now() - item.at > SETTLE_MS) await quiet(notify.clear(item.key));
  }
}
