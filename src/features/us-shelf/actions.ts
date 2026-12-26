// Everything the Shelf writes (spec 4.1, 4.4–4.7, 7). Plain optimistic writes, so all of it works out of range; only
// choosing tonight's title asks the server first when it can.
import { link } from '@/core/nav';
import { connection, db, newId, now, type BatchOp, type Json, type Member } from '@/core/sdk';
import { day, notify, settings } from '@/core/services';
import { moment } from '@/kits/us-common-kit';
import { keyAt, keyBetween, keysBetween, patchKeepingPrev, restore, softDelete } from '@/kits/us-plan-kit';
import { markDone } from '@/kits/us-seal-kit';
import {
  againPatch, copyIdOf, dropIndex, effectiveState, finishPatch, planFold, pruneDays, readItem, sortWant, topKey,
} from './logic/items';
import { readNight } from './logic/live';
import { dealPool, nextPrev, type Evening } from './logic/night';
import { ITEMS, NIGHTS, itemRef, pairIdOf } from './refs';
import type { CloseReason, Item, ItemDoc, Kind, LocalDay, Mood, Night, NightDoc, PickHow, Who } from './types';

export const SETTING = {
  filter: 'us-shelf.filter', sort: 'us-shelf.sort', lastKind: 'us-shelf.lastKind', tonight: 'us-shelf.tonight',
  hushed: 'us-shelf.hushed', hushedRecs: 'us-shelf.hushedRecs', backSeen: 'us-shelf.backSeen', visitAt: 'us-shelf.visitAt',
  feedTitles: 'us-shelf.feedTitles',
} as const;

export interface Two { me: Member; partner: Member | null; members: string[] }

/** For writes nobody waits for. A refused one is rolled back, and the app says so itself. */
export function background(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn(`us-shelf: ${what} did not go through`, error));
}
const merge = (coll: string, id: string, patch: object, what: string): void => background(what, db.merge(coll, id, patch as Json));
const batch = (ops: BatchOp[], what: string): void => background(what, db.batch(ops));

const named = (e: unknown, name: string): boolean => e instanceof Error && e.name === name;

/** The newest documents, for writes that follow each other faster than the screen redraws. */
const itemsNow = (): Item[] => db.list<ItemDoc>(ITEMS).flatMap((d) => (typeof d.data?.deletedAt === 'number' ? [] : readItem(d) ?? []));
const wantNow = (two: Two): Item[] => sortWant(itemsNow().filter((i) => effectiveState(i, two.members) === 'want'), 'ours');

// ── the queue ────────────────────────────────────────────────────────────────────────────────────────────

export interface Fields { title: string; kind: Kind; who: Who; from?: string; note?: string; moods?: readonly Mood[] }
const moodMap = (moods: readonly Mood[] | undefined): Partial<Record<Mood, true>> | undefined =>
  moods?.length ? Object.fromEntries(moods.map((m) => [m, true as const])) : undefined;

function fresh(two: Two, f: Fields, pos: string, notTwin?: string): ItemDoc {
  const moods = moodMap(f.moods);
  return {
    v: 1, title: f.title.trim(), kind: f.kind, who: f.who, by: two.me.id, pos, state: 'want', round: 1,
    ...(f.from?.trim() ? { from: f.from.trim() } : {}),
    ...(f.note?.trim() ? { note: f.note.trim() } : {}),
    ...(moods ? { moods } : {}),
    ...(f.who === 'both' || f.who === two.me.id ? { keen: { [two.me.id]: now() } } : {}),
    ...(notTwin ? { notTwin: { [notTwin]: true as const } } : {}),
  };
}

/** Puts one thing up. `notTwin` is the namesake it was knowingly put up beside. */
export function putUp(two: Two, f: Fields, notTwin?: string): string {
  const id = newId();
  background('putting something up', db.set(ITEMS, id, fresh(two, f, keyBetween(wantNow(two).at(-1)?.pos ?? null, null), notTwin)));
  return id;
}

export function putUpAll(two: Two, titles: readonly string[], f: Omit<Fields, 'title'>): string[] {
  const keys = keysBetween(wantNow(two).at(-1)?.pos ?? null, null, titles.length);
  const ops = titles.map((title, i): BatchOp => ({ op: 'set', coll: ITEMS, id: newId(), data: fresh(two, { ...f, title }, keys[i] ?? '') as unknown as Json }));
  batch(ops, 'putting several things up');
  return ops.map((o) => o.id);
}

/** Title and note remember who wrote what, so that two edits made apart can both be kept. */
export function editItem(two: Two, item: Item, f: Fields): void {
  const text = async (): Promise<void> => {
    if (f.title.trim() !== item.title) await patchKeepingPrev<ItemDoc>(ITEMS, item.id, 'title', f.title.trim(), two.me.id);
    if ((f.note ?? '').trim() !== (item.note ?? '')) await patchKeepingPrev<ItemDoc>(ITEMS, item.id, 'note', (f.note ?? '').trim(), two.me.id);
  };
  background('editing', text());
  const moods = Object.fromEntries([
    ...Object.keys(item.moods ?? {}).filter((m) => !f.moods?.includes(m as Mood)).map((m) => [m, null] as const),
    ...(f.moods ?? []).map((m) => [m, true] as const),
  ]);
  merge(ITEMS, item.id, { kind: f.kind, who: f.who, from: f.from?.trim() || null, moods }, 'editing');
}

export const setKeen = (two: Two, item: Item, on: boolean): void =>
  merge(ITEMS, item.id, { keen: { [two.me.id]: on ? now() : null } }, 'marking keen');

/** Writes one position (and, very rarely, untangles neighbours that shared one). */
function moveTo(two: Two, id: string, index: (others: Item[]) => number): void {
  const others = wantNow(two).filter((i) => i.id !== id);
  const { keys, fixes } = keyAt(others, index(others));
  batch([{ op: 'merge', coll: ITEMS, id, patch: { pos: keys[0] ?? '' } }, ...fixes.map((f): BatchOp => ({ op: 'merge', coll: ITEMS, id: f.id, patch: { pos: f.pos } }))], 'moving a row');
}
export const moveToTop = (two: Two, item: Item): void => moveTo(two, item.id, () => 0);
/** `view` is the list as it should look, with the moved row in its new place. */
export const moveInView = (two: Two, item: Item, view: readonly string[]): void => moveTo(two, item.id, (others) => dropIndex(others, view, item.id));

export function fold(two: Two, one: Item, other: Item): void {
  const plan = planFold(one, other);
  batch([
    { op: 'merge', coll: ITEMS, id: plan.keep, patch: plan.patch as Json },
    { op: 'merge', coll: ITEMS, id: plan.drop, patch: { deletedAt: now(), deletedBy: two.me.id } },
  ], 'folding twins');
}
export const markDifferent = (one: Item, other: Item): void => batch([
  { op: 'merge', coll: ITEMS, id: one.id, patch: { notTwin: { [other.id]: true } } },
  { op: 'merge', coll: ITEMS, id: other.id, patch: { notTwin: { [one.id]: true } } },
], 'telling twins apart');

export const takeDown = (two: Two, item: Item): void => background('taking something down', softDelete(ITEMS, item.id, two.me.id));
export const putBack = (id: string): void => background('putting something back', restore(ITEMS, id));

// ── states ───────────────────────────────────────────────────────────────────────────────────────────────

export const start = (item: Item): void => merge(ITEMS, item.id, { state: 'going', startedAt: now() }, 'starting');
export const backToWant = (item: Item): void => merge(ITEMS, item.id, { state: 'want', startedAt: null }, 'going back to Want');
export const drift = (item: Item): void => merge(ITEMS, item.id, { state: 'done', outcome: 'drifted', driftedDay: day.today() }, 'letting something drift');
export const undoDrift = (item: Item): void => merge(ITEMS, item.id, { state: item.state, outcome: item.outcome ?? null, driftedDay: item.driftedDay ?? null }, 'bringing something back');
export const goAgain = (two: Two, item: Item): void => merge(ITEMS, item.id, againPatch(item, topKey(wantNow(two))), 'going again');
export const notFinished = (item: Item): void => merge(ITEMS, item.id, { state: 'going', outcome: null, doneBy: null }, 'taking a finish back');
export const notMeYet = (two: Two, item: Item): void => merge(ITEMS, item.id, { state: 'going', doneBy: { [two.me.id]: null } }, 'taking my finish back');
export const share = (item: Item): void => merge(ITEMS, item.id, { who: 'both' }, 'sharing');

export function finish(two: Two, item: Item, o: { day: LocalDay; both: boolean; offFeed?: boolean }): void {
  const patch = finishPatch(item, two.members, two.me.id, o.day, o.both);
  merge(ITEMS, item.id, { ...patch, ...(o.offFeed === undefined ? {} : { offFeed: o.offFeed }) }, 'finishing');
  if (patch.state === 'done') background('telling waiting letters', markDone(itemRef(item)));
  payFinish(two, item);
}

/** Two guards against paying twice: the round noted on the item, and the daily cap of the moment itself. */
export function payFinish(two: Two, item: Item): void {
  const paid = db.get<ItemDoc>(ITEMS, item.id)?.data?.paid?.[two.me.id] ?? 0;
  if (paid >= item.round) return;
  merge(ITEMS, item.id, { paid: { [two.me.id]: item.round } }, 'noting a reward');
  moment('shelf.finished');
}
/** Once per item, ever, however often either of us looks: the key sees to it. */
export function payTogether(item: Item): void {
  const quiet = item.offFeed === true || !settings.getSpace<boolean>(SETTING.feedTitles, true);
  moment('shelf.finished-together', quiet ? { key: item.id, text: '' } : { key: item.id, about: itemRef(item) });
}

// ── recommendations ──────────────────────────────────────────────────────────────────────────────────────

const recKey = (item: Item): string => `us-shelf:rec:${item.id}`;

export function recommend(two: Two, item: Item, line: string): void {
  merge(ITEMS, item.id, { rec: { at: now(), line: line.trim() || null } }, 'recommending');
  background('leaving a note', notify.partner({
    feature: 'us-shelf', kind: 'gift', title: `${two.me.name} thinks you'd like ${item.title}`, link: link('us-shelf', `/item/${item.id}`), key: recKey(item),
    ...(line.trim() ? { body: line.trim() } : {}),
  }));
}

export function answerRec(two: Two, item: Item, answer: 'mine' | 'together' | 'no', hushed: readonly string[]): void {
  background('clearing a note', notify.clear(recKey(item), { who: 'me' }));
  if (answer === 'together') return share(item);
  // Mine or not, it has had its answer, and only this phone's owner knows which.
  background('answering', settings.setMine(SETTING.hushedRecs, [item.id, ...hushed.filter((id) => id !== item.id)].slice(0, 200)));
  if (answer === 'no' || itemsNow().some((i) => i.id === copyIdOf(item))) return;
  const f: Fields = { title: item.title, kind: item.kind, who: two.me.id, from: two.partner?.name, moods: Object.keys(item.moods ?? {}) as Mood[] };
  background('keeping a copy', db.set(ITEMS, copyIdOf(item), fresh(two, f, keyBetween(wantNow(two).at(-1)?.pos ?? null, null))));
}

// ── small answers ────────────────────────────────────────────────────────────────────────────────────────

export function hush(item: Item, hushed: Record<string, LocalDay>): void {
  background('remembering "not yet"', settings.setMine(SETTING.hushed, pruneDays({ ...hushed, [pairIdOf(item)]: day.today() })));
}

// ── Tonight? ─────────────────────────────────────────────────────────────────────────────────────────────

const nightKey = (id: string): string => `us-shelf:night:${id}`;
const matchKey = (id: string): string => `us-shelf:match:${id}`;
const pickKey = (id: string): string => `us-shelf:pick:${id}`;
export const verdictKey = (item: Item, by: string): string => `us-shelf:verdict:${pairIdOf(item)}:${by}`;

const nightAt = (id: string): Night | null => {
  const d = db.get<NightDoc>(NIGHTS, id);
  return d ? readNight(d) : null;
};
/** What a round ended on, as this phone knows it now. */
export const pickOf = (id: string): string | undefined => nightAt(id)?.pick;
const settleNotices = (nightId: string): void => {
  background('clearing notes', notify.clear(nightKey(nightId)));
  background('clearing notes', notify.clear(matchKey(nightId)));
};

/** Deals a new round, closing `after` first when this is another handful. */
export function deal(two: Two, items: readonly Item[], evening: Evening, after?: Night): string {
  const id = newId();
  const prev = after ? nextPrev(after) : [];
  const doc: NightDoc = {
    v: 1, by: two.me.id, at: now(), kind: evening.kind, pool: dealPool(items, two.members, { ...evening, prev }, id),
    ...(evening.mood ? { mood: evening.mood } : {}), ...(prev.length ? { prev } : {}),
  };
  batch([...(after ? [closeOp(after.id, 'redealt')] : []), { op: 'set', coll: NIGHTS, id, data: doc as unknown as Json }], 'dealing');
  if (after) settleNotices(after.id);
  background('telling my partner', notify.partner({
    feature: 'us-shelf', kind: 'turn', title: `${two.me.name} dealt tonight's cards`, body: 'Swipe a few and see where you overlap.',
    link: link('us-shelf', '/tonight'), key: nightKey(id),
  }));
  return id;
}
const closeOp = (id: string, reason: CloseReason): BatchOp => ({ op: 'merge', coll: NIGHTS, id, patch: { closedAt: now(), reason } });
export function closeNight(id: string, reason: CloseReason): void {
  batch([closeOp(id, reason)], 'closing a round');
  settleNotices(id);
}

/** The one thing that fits needs no cards: a round of one, already decided. */
export function startOnly(two: Two, item: Item, evening: Evening): void {
  const at = now();
  const id = newId();
  const doc: NightDoc = {
    v: 1, by: two.me.id, at, kind: evening.kind, ...(evening.mood ? { mood: evening.mood } : {}),
    pool: [item.id], pick: item.id, how: 'only-one', pickedBy: two.me.id, pickedAt: at,
  };
  batch([
    { op: 'set', coll: NIGHTS, id, data: doc as unknown as Json },
    { op: 'merge', coll: ITEMS, id: item.id, patch: { state: 'going', startedAt: at } },
  ], 'starting the only one');
  tellPick(id, item);
}
const tellPick = (nightId: string, item: Item): void => background('telling my partner', notify.partner({
  feature: 'us-shelf', kind: 'info', title: `Tonight: ${item.title}`, link: link('us-shelf', `/item/${item.id}`), key: pickKey(nightId),
}));

export type PickResult = 'mine' | 'theirs' | 'gone';

/**
 * Chooses tonight's title. In range the round is compared first, so that two taps at once give one answer; out of range
 * it is a plain write, and the later of two different picks names the evening.
 */
export async function pickNight(two: Two, nightId: string, item: Item, how: PickHow, partnerHere: boolean): Promise<PickResult> {
  const write = (rev?: number): Promise<void> => db.batch([
    { op: 'merge', coll: NIGHTS, id: nightId, patch: { pick: item.id, how, pickedBy: two.me.id, pickedAt: now() }, ...(rev === undefined ? {} : { opts: { ifRev: rev } }) },
    { op: 'merge', coll: ITEMS, id: item.id, patch: { state: 'going', startedAt: now() } },
  ]);
  let result: PickResult | null = null;
  for (let tries = 0; result === null; tries++) {
    const night = nightAt(nightId);
    if (!night || typeof night.closedAt === 'number') return 'gone';
    if (night.pick) return night.pick === item.id ? 'mine' : 'theirs';
    if (tries >= 3 || !connection.get().online || night.pending || night.rev === 0) {
      background('choosing tonight', write());
      result = 'mine';
      break;
    }
    try {
      await write(night.rev);
      result = 'mine';
    } catch (e) {
      if (named(e, 'ConflictError')) continue;
      if (!named(e, 'OfflineError')) throw e;
      if (nightAt(nightId)?.pick) continue; // it arrived after all, or theirs did
      background('choosing tonight', write());
      result = 'mine';
    }
  }
  settleNotices(nightId);
  if (!partnerHere) tellPick(nightId, item);
  return result;
}

export const tideTurns = (two: Two, night: Night, itemId: string, n: 0 | 1 | 2): void =>
  merge(NIGHTS, night.id, { tide: { item: itemId, n, by: two.me.id, at: now() } }, 'asking the tide');

export const tellMatch = (nightId: string, title: string): void => background('telling my partner', notify.partner({
  feature: 'us-shelf', kind: 'gift', title: 'You both fancy something', body: title, link: link('us-shelf', '/tonight'), key: matchKey(nightId),
}));
export const tellVerdict = (two: Two, item: Item): void => background('leaving a note', notify.partner({
  feature: 'us-shelf', kind: 'gift', title: `${two.me.name} left a verdict on ${item.title}`, link: link('us-shelf', `/item/${item.id}`), key: verdictKey(item, two.me.id),
}));
export const forgetVerdictNote = (two: Two, item: Item): void => background('clearing a note', notify.clear(verdictKey(item, two.me.id), { who: 'partner' }));

/** Opening Tonight? has answered "the cards are out". */
export const sawCards = (nightId: string): void => {
  background('clearing notes', notify.clear(nightKey(nightId), { who: 'me' }));
};
/** Opening an item has answered every note about it. */
export function sawItem(two: Two, item: Item, nights: readonly Night[]): void {
  const keys = [...nights.filter((n) => n.pick === item.id).map((n) => pickKey(n.id)), ...(two.partner ? [verdictKey(item, two.partner.id)] : [])];
  for (const key of keys) background('clearing notes', notify.clear(key, { who: 'me' }));
}

/** My own rounds from more than three months ago. */
export async function sweepNights(two: Two): Promise<void> {
  const old = (await db.fetch<NightDoc>(NIGHTS)).filter((d) => d.data?.by === two.me.id && now() - d.data.at > 90 * 86_400_000);
  await Promise.all(old.map((d) => db.del(NIGHTS, d.id)));
}
