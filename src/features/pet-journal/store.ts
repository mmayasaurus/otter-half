// Hooks and actions over the document SDK. What a partner can see is decided by the planners in logic/show.ts and
// logic/rounds.ts; this file only runs their plans.
import { useEffect, useMemo, useState } from 'react';
import { db, idTime, newId, now, session, useCollection, useDoc, useMe } from '@/core/sdk';
import type { BatchOp, Json, Member } from '@/core/sdk';
import { day, notify, useMySetting, useToday } from '@/core/services';
import type { InboxItem } from '@/core/services';
import { link } from '@/core/nav';
import { logPiece, undoRecent } from './care';
import { dropAllDrafts } from './drafts';
import { buildPage, editPage } from './logic/pages';
import type { Draft } from './logic/pages';
import { REPLIES, ROUNDS, cleanThings, ownId, pickRound, planTakeBackSet, sealKey, setId } from './logic/rounds';
import type { Pick as RoundPick } from './logic/rounds';
import {
  RECONCILE_AGE_MS, SHOWN, answerKey, keysOfPage, mayTellAboutPage, pageKey, pagesFor, pagesOf, planDelete, planEdit, planShow, planTakeBack,
  reconcile, replyKey, tidesKey,
} from './logic/show';
import { addMonths, isMonth, monthOf, monthsBetween } from './logic/weeks';
import { byNewest, listPages, listReplies, listSets, listShown, rowsOf, splitSets, toPage, toReply, toSet, toShown } from './rows';
import type { Sets } from './rows';
import { LIMITS } from './types';
import type { Page, PageRow, Prompt, Reply, ReplyKind, ReplyRow, Round, SetRow, ShownPage, ShownRow, Tide, TidePrefs, TideSet, Weekday } from './types';

export const ID = 'pet-journal';
const PREFS = 'pet-journal.prefs';
export interface Who { me: Member; partner: Member | null }

const warn = (error: unknown): void => console.warn(`[${ID}]`, error);
const quiet = (work: Promise<unknown>): Promise<void> => work.then(() => undefined, warn);
const BATCH = 100;
async function run(ops: readonly BatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH) await db.batch(ops.slice(i, i + BATCH));
}
/** Items I sent about something that is no longer there. */
const unsay = (keys: readonly string[]): void => new Set(keys).forEach((key) => void quiet(notify.clear(key)));
/** I am looking at it now. My own inbox only: the other phone's items are none of my business. */
export const noticed = (...keys: string[]): void => keys.forEach((key) => void quiet(notify.clear(key, { who: 'me' })));

// ---- reading ------------------------------------------------------------------------------------------------------

const recentMonths = (today: string): [string, string, string] => {
  const m = monthOf(today);
  return [m, addMonths(m, -1), addMonths(m, -2)];
};
/** My pages of this month and the two before it, newest first. */
export function useRecentPages(): { pages: PageRow[]; loading: boolean } {
  const [a, b, c] = recentMonths(useToday());
  const A = useCollection<Page>(pagesOf(a));
  const B = useCollection<Page>(pagesOf(b));
  const C = useCollection<Page>(pagesOf(c));
  const pages = useMemo(() => byNewest([...rowsOf(A.docs, toPage), ...rowsOf(B.docs, toPage), ...rowsOf(C.docs, toPage)]), [A.docs, B.docs, C.docs]);
  return { pages, loading: A.loading || B.loading || C.loading };
}
export function useMonthPages(month: string): { pages: PageRow[]; loading: boolean } {
  const { docs, loading } = useCollection<Page>(pagesOf(month));
  return { pages: useMemo(() => byNewest(rowsOf(docs, toPage)), [docs]), loading };
}
const DAY_MS = 86_400_000;
/** The months a page may sit in, by when its id was made. A neighbour counts too: the shard follows the writer's own midnight. */
const monthsOfId = (id: string): string[] => {
  const t = idTime(id);
  return Number.isNaN(t) ? [] : [...new Set([t, t - DAY_MS, t + DAY_MS].map((at) => monthOf(day.key(at))))];
};
/** One page of mine. Links inside the module name its month; for a bare link the id tells. */
export function useMyPage(id: string, hint?: string | null): { page: PageRow | undefined; loading: boolean } {
  const today = useToday();
  const { pages, loading } = useRecentPages();
  const [found, setFound] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const old = useMonthPages(found ?? (isMonth(hint) ? hint : monthOf(today)));
  const page = pages.find((p) => p.id === id) ?? old.pages.find((p) => p.id === id);
  const lost = !page && !loading && !old.loading;
  useEffect(() => {
    if (!lost || searched) return undefined;
    let alive = true;
    void (async () => {
      const months = monthsOfId(id);
      await Promise.all(months.map((m) => quiet(db.load(pagesOf(m)))));
      if (!alive) return;
      setFound(months.find((m) => db.get(pagesOf(m), id)) ?? null);
      setSearched(true);
    })();
    return () => {
      alive = false;
    };
  }, [lost, searched, id]);
  return { page, loading: !page && !searched };
}

export function useShown(): { shown: ShownRow[]; loading: boolean } {
  const { docs, loading } = useCollection<ShownPage>(SHOWN);
  return { shown: useMemo(() => [...rowsOf(docs, toShown)].sort((a, b) => b.shownAt - a.shownAt || (a.id < b.id ? 1 : -1)), [docs]), loading };
}
const REPLY_ORDER: ReplyKind[] = ['paw', 'line', 'ask'];
/** Replies to one target, or all of them; gesture first, then words, then the question. */
export function useReplies(target?: string): ReplyRow[] {
  const { docs } = useCollection<Reply>(REPLIES);
  return useMemo(
    () => rowsOf(docs, toReply).filter((r) => target === undefined || r.target === target).sort((a, b) => REPLY_ORDER.indexOf(a.kind) - REPLY_ORDER.indexOf(b.kind)),
    [docs, target],
  );
}
export function useSets(): Sets & { loading: boolean } {
  const me = useMe().id;
  const { docs, loading } = useCollection<TideSet>(ROUNDS);
  return useMemo(() => ({ ...splitSets(rowsOf(docs, toSet), me), loading }), [docs, me, loading]);
}

export interface TideDay { /** undefined = never chosen, null = no day for now */ day: Weekday | null | undefined; T: Weekday; off: boolean; loading: boolean }
const asDay = (v: unknown): Weekday | null | undefined => (v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6) ? v as Weekday | null : undefined);
export function useTideDay(memberId: string | undefined): TideDay {
  const { data, loading } = useDoc<TidePrefs>(PREFS, memberId ?? null);
  const d = asDay(data?.tideDay);
  return { day: d, T: d ?? 0, off: d === null, loading };
}
export const setTideDay = (me: string, tideDay: Weekday | null): Promise<unknown> => db.set<TidePrefs>(PREFS, me, { v: 1, tideDay });

/** The round open to me, with everything it was decided from. */
export function useOpenRound(who: Who): { pick: RoundPick | null; sets: Sets; tide: TideDay; loading: boolean } {
  const today = useToday();
  const { mine, theirs, loading } = useSets();
  const tide = useTideDay(who.me.id);
  return useMemo(() => ({
    pick: pickRound({ today, T: tide.T, off: tide.off, mine: mine.map((m) => m.round), theirs: theirs.map((t) => t.round) }),
    sets: { mine, theirs }, tide, loading: loading || tide.loading,
  }), [today, mine, theirs, tide, loading]);
}

// ---- markers, private to me -----------------------------------------------------------------------------------------

export const useSeenLeftAt = (): [number, (v: number) => Promise<void>] => useMySetting(`${ID}.seenLeftAt`, 0);
/** Pages of my partner's I have opened one by one, so the others stay in the tray. */
export const useOpenedLeft = (): [string[], (v: string[]) => Promise<void>] => useMySetting<string[]>(`${ID}.openedLeft`, []);
export const useSeenRound = (): [string, (v: string) => Promise<void>] => useMySetting(`${ID}.seenRound`, '');
export const usePaidRound = (): [string, (v: string) => Promise<void>] => useMySetting(`${ID}.paidRound`, '');
/** When the newest gesture I have already watched was sent. */
export const useSeenPawAt = (): [number, (v: number) => Promise<void>] => useMySetting(`${ID}.seenPawAt`, 0);
export const saveQuietly = (work: Promise<unknown>): void => void quiet(work);

// ---- pages ----------------------------------------------------------------------------------------------------------

/** The freshest copy of a page this phone has; the caller may hold a row from an earlier render. */
const fresh = (p: PageRow): PageRow | undefined => listPages(monthOf(p.day)).find((x) => x.id === p.id);

export interface NewPage { kind: 'prompt' | 'free' | 'one'; draft: Draft; prompt?: Prompt; item?: string; quietDay?: boolean }
/** Saves a page, always for me alone. The care log follows in the background. */
export async function savePage({ item, quietDay, ...input }: NewPage): Promise<{ id: string; month: string } | null> {
  const page = buildPage({ ...input, day: day.today(), at: now() });
  if (!page) return null;
  const id = newId();
  const coll = pagesFor(page);
  await db.set<Page>(coll, id, quietDay ? { ...page, quiet: true } : page, { private: true });
  void logPiece({ coll, id, piece: input.kind === 'one' ? 'one' : 'page', ...(item ? { item } : {}) });
  return { id, month: monthOf(page.day) };
}
export async function saveEdit(who: Who, page: PageRow, draft: Draft): Promise<boolean> {
  const row = fresh(page);
  const next = row && editPage(row, draft, now());
  if (!next) return false;
  await run(planEdit(next, page.id, who.me.id));
  return true;
}

export async function showPage({ me, partner }: Who, page: PageRow): Promise<void> {
  const row = fresh(page);
  if (!row || !partner) return;
  const tellThem = mayTellAboutPage(listShown(), me.id, page.id, (at) => day.key(at) === day.today());
  await run(planShow(row, page.id, me.id, now()));
  if (!tellThem) return;
  void quiet(notify.partner({ feature: ID, kind: 'gift', title: `${me.name} left you a page`, link: link(ID, `/page/${page.id}`), key: pageKey(page.id) }));
}
export async function takePageBack(page: PageRow): Promise<void> {
  const row = fresh(page);
  if (!row) return;
  await run(planTakeBack(row, page.id, listReplies()));
  unsay(keysOfPage(page.id));
}
/** For "From me": the page behind a copy may sit in a month this phone has not opened yet. */
export async function takeShownBack(copy: ShownRow): Promise<void> {
  const month = monthOf(copy.day);
  await quiet(db.load(pagesOf(month)));
  const page = listPages(month).find((p) => p.id === copy.id);
  if (page) return takePageBack(page);
  // The copy outlived its page: remove what can be read, which is all this button promises.
  await run([{ op: 'del', coll: SHOWN, id: copy.id }, ...listReplies().filter((r) => r.target === copy.id).map((r): BatchOp => ({ op: 'del', coll: REPLIES, id: r.id }))]);
  unsay(keysOfPage(copy.id));
}
export async function deletePage(page: PageRow): Promise<void> {
  const row = fresh(page);
  if (!row) return;
  await run(planDelete(row, page.id, listReplies()));
  if (row.shownAt) unsay(keysOfPage(page.id));
  void quiet(undoRecent(row.careId, row.at, now()));
}

// ---- Three Good Tides -------------------------------------------------------------------------------------------------

export async function saveSet({ me, partner }: Who, round: Round, typed: readonly Tide[], mode: 'sealed' | 'own', item?: string): Promise<void> {
  await db.load(ROUNDS);
  const own = mode === 'own' || !partner;
  const id = own ? ownId(round, me.id) : setId(round, me.id);
  const set: TideSet = { v: 1, by: me.id, round, day: day.today(), at: now(), mode: own ? 'own' : 'sealed', things: cleanThings(typed) };
  const theirs = splitSets(listSets(), me.id).theirs.find((t) => t.round === round);
  // The seal only opens a pair while both still carry it. Once theirs is open, mine joins it in the open.
  await db.set<TideSet>(ROUNDS, id, set, own ? { private: true } : theirs?.open ? undefined : { sealed: sealKey(round) });
  void logPiece({ coll: ROUNDS, id, piece: 'tides', ...(item ? { item } : {}) });
  if (own) return;
  void quiet(notify.partner({
    feature: ID, kind: 'gift', link: link(ID, `/tides/${round}`), key: tidesKey(round),
    ...(theirs ? { title: 'Three Good Tides are open', body: 'Both sets, side by side.' } : { title: `${me.name} set out three good tides`, body: 'Yours open both.' }),
  }));
}
/** New words for a set that nobody else has read. False when it opened in the meantime: then the first version stands. */
export async function editSet(row: SetRow, typed: readonly Tide[]): Promise<boolean> {
  const cur = listSets().find((s) => s.id === row.id);
  if (!cur?.set || cur.open) return false;
  await db.merge(ROUNDS, row.id, { things: cleanThings(typed) }, row.mode === 'own' ? { private: true } : { sealed: sealKey(row.round) });
  return true;
}
/** Out of the reeds again, unread. */
export async function takeSetOut(row: SetRow): Promise<boolean> {
  const cur = listSets().find((s) => s.id === row.id);
  if (!cur?.set || cur.open) return false;
  await db.del(ROUNDS, row.id);
  if (row.mode === 'sealed') void quiet(notify.clear(tidesKey(row.round), { who: 'partner' }));
  void quiet(undoRecent(cur.set.careId, cur.at, now()));
  return true;
}
export async function takeSetBack({ me }: Who, row: SetRow): Promise<void> {
  const cur = listSets().find((s) => s.id === row.id);
  if (!cur?.set || !cur.open) return;
  await run(planTakeBackSet(cur.set, me.id, listReplies()));
  void quiet(notify.clear(tidesKey(row.round), { who: 'partner' }));
  unsay([replyKey(row.id), answerKey(row.id)]);
}

// ---- replies ------------------------------------------------------------------------------------------------------------

/** Where a reply's target is read. */
const placeOf = (target: string): string => {
  const set = listSets().find((s) => s.id === target);
  return link(ID, set ? `/tides/${set.round}` : `/page/${target}`);
};
const exists = (target: string): boolean => Boolean(db.get(SHOWN, target)) || listSets().some((s) => s.id === target && s.open);

/** One of each kind per target, with a fixed id: sending again replaces it, and an answer to the old one goes with it. */
export async function sendReply({ me }: Who, target: string, kind: ReplyKind, what: { paw?: string; text?: string; askId?: string }): Promise<boolean> {
  if (!exists(target)) return false;
  const text = what.text?.trim().slice(0, LIMITS.reply);
  if (kind === 'line' && !text) return false;
  const first = !listReplies().some((r) => r.target === target && r.from === me.id);
  const reply: Reply = {
    v: 1, target, from: me.id, kind, at: now(),
    ...(what.paw ? { paw: what.paw } : {}), ...(what.askId ? { askId: what.askId } : {}), ...(text ? { text } : {}),
  };
  await db.set<Reply>(REPLIES, `${target}.${kind}`, reply);
  if (first) void quiet(notify.partner({ feature: ID, kind: 'info', title: `${me.name} wrote back in Reed Notes`, link: placeOf(target), key: replyKey(target) }));
  return true;
}
export async function takeReplyBack({ me }: Who, reply: ReplyRow): Promise<void> {
  await db.del(REPLIES, reply.id);
  if (!listReplies().some((r) => r.target === reply.target && r.from === me.id)) void quiet(notify.clear(replyKey(reply.target), { who: 'partner' }));
}
export async function respond({ me }: Who, reply: ReplyRow, kind: 'thanks' | 'answer' | 'in-person', words?: string): Promise<void> {
  const text = words?.trim().slice(0, LIMITS.answer);
  if (!db.get(REPLIES, reply.id) || (kind === 'answer' && !text)) return;
  await db.merge(REPLIES, reply.id, { reply: { kind, text: kind === 'answer' && text ? text : null, at: now() } });
  if (kind === 'answer') {
    void quiet(notify.partner({ feature: ID, kind: 'info', title: `${me.name} told you more`, link: placeOf(reply.target), key: answerKey(reply.target) }));
  }
}

// ---- everything at once ---------------------------------------------------------------------------------------------------

/** True only when this phone holds everything the server has in these collections. */
async function current(colls: readonly string[]): Promise<boolean> {
  try {
    return (await Promise.all(colls.map((c) => db.refresh(c)))).every(Boolean);
  } catch (error) {
    warn(error);
    return false;
  }
}
/** Every page and set I ever wrote here. Needs a connection, so that nothing stays behind unnoticed. */
export async function deleteEverything({ me }: Who): Promise<boolean> {
  const months = monthsBetween(monthOf(day.key(me.joinedAt)), addMonths(monthOf(day.today()), 1));
  if (!(await current([SHOWN, ROUNDS, REPLIES, ...months.map(pagesOf)]))) return false;
  const targets = new Set<string>();
  const ops: BatchOp[] = [];
  for (const month of months) {
    for (const d of db.list<Json>(pagesOf(month))) if (d.createdBy === me.id) ops.push({ op: 'del', coll: pagesOf(month), id: d.id });
  }
  const mine = [...listShown().map((s) => ({ ...s, coll: SHOWN })), ...listSets().map((s) => ({ ...s, coll: ROUNDS }))].filter((s) => s.by === me.id);
  for (const s of mine) {
    targets.add(s.id);
    ops.push({ op: 'del', coll: s.coll, id: s.id });
  }
  for (const r of listReplies()) if (targets.has(r.target)) ops.push({ op: 'del', coll: REPLIES, id: r.id });
  const rounds = listSets().filter((s) => s.by === me.id && s.mode === 'sealed').map((s) => s.round);
  await run(ops);
  unsay([...targets].flatMap(keysOfPage));
  for (const round of rounds) void quiet(notify.clear(tidesKey(round), { who: 'partner' }));
  await dropAllDrafts(me.id);
  return true;
}

/** What an interrupted device left behind, and inbox items about things that are gone. Only ever takes visibility away. */
export async function tidy(inbox: readonly InboxItem[]): Promise<void> {
  const me = session.get().me?.id;
  const recent = recentMonths(day.today());
  // "It is not here" must mean "it does not exist": without a current copy of everything, nothing is judged today.
  if (!me || !(await current([SHOWN, ROUNDS, REPLIES, ...recent.map(pagesOf)]))) return;
  const months = new Set<string>(recent);
  const unread = new Set<string>();
  for (const s of listShown()) {
    const month = monthOf(s.day);
    if (s.by !== me || months.has(month) || unread.has(month)) continue;
    (await current([pagesOf(month)]) ? months : unread).add(month);
  }
  const at = now();
  const unjudged = listShown().filter((s) => unread.has(monthOf(s.day)));
  const open = listSets().filter((s) => s.open).map((s) => s.id);
  const plan = reconcile({
    me, now: at, pages: [...months].flatMap(listPages), shown: listShown().filter((s) => !unjudged.includes(s)), replies: listReplies(),
    openSets: [...open, ...unjudged.map((s) => s.id)], // a reply to a copy that could not be judged is not judged either
  });
  // An answer that met a reply already taken back leaves a stub without a target.
  const stubs = db.list<Partial<Reply>>(REPLIES).filter((d) => d.data && d.data.target === undefined && !d.pending && at - d.updatedAt > RECONCILE_AGE_MS);
  await run([...plan.ops, ...stubs.map((d): BatchOp => ({ op: 'del', coll: REPLIES, id: d.id }))]);
  unsay(plan.clear);

  const alive = new Set([...listShown().map((s) => s.id), ...open]);
  const rounds = new Set(listSets().filter((s) => s.by !== me).map((s) => s.round));
  for (const item of inbox) {
    const m = item.feature === ID ? /^pet-journal:(tides|page|reply|answer):(.+)$/.exec(item.key ?? '') : null;
    if (!m || !item.key || at - item.at <= RECONCILE_AGE_MS) continue;
    if (m[1] === 'tides' ? !rounds.has(m[2]) : !alive.has(m[2])) noticed(item.key);
  }
}
