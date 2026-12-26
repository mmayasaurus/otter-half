// Everything shared that this module writes: dreams, wishes and gift cards. Plain merges only, so it all works offline.
import { blobs, db, newId, now, type BatchOp, type Json } from '@/core/sdk';
import { day as days, notify } from '@/core/services';
import { link } from '@/core/nav';
import { isKept, keep, moment, setMySide, unkeep, type Keepsake, type MemberId } from '@/kits/us-common-kit';
import { patchKeepingPrev, purgeRemoved, restore, softDelete, splitQuickAdd } from '@/kits/us-plan-kit';
import { COLL, DAY_MS, FEATURE, PASTE_MAX, PHOTO_EDGE, PRIVATE_PURGE_DAYS, QUIET_AFTER_DAYS, TITLE_MAX, WHERE_MAX, WHY_MAX, WISH_NOTE_MAX, LINE_MAX } from './constants';
import { COPY } from './copy';
import { isQuiet, keepInputOf, liveDreams, needsSettling, stampPatch, unstampPatch, type DreamRow, type Stamp } from './logic/dreams';
import { cleanSide, giftCardFrom, giftPatch, type Preview } from './logic/gift';
import { placeAt, placeOnTop, type Placement } from './logic/order';
import { cleanLine, cleanText } from './logic/text';
import { canHint, wishesOf } from './logic/wishes';
import { getIdea, givenOps, setShown } from './private/store';
import { dreamRef, giftRef, routes } from './refs';
import { parseDream, parseGift, parseWish, rowsOf, type Dream, type DreamCategory, type GiftCard, type PriceBand, type Wish } from './types';

type Patch = Record<string, unknown>;
const json = (v: unknown): Json => v as Json;
const mergeOp = (coll: string, id: string, patch: Patch): BatchOp => ({ op: 'merge', coll, id, patch: json(patch) });
const setOp = (coll: string, id: string, data: object): BatchOp => ({ op: 'set', coll, id, data: json(data) });
const fixOps = (coll: string, p: Placement): BatchOp[] => p.fixes.map((f) => mergeOp(coll, f.id, { pos: f.pos }));

/** For writes nobody waits for. The platform shows its own notice when one is refused. Never used from the stash. */
export const background = (work: Promise<unknown>): void => {
  work.catch((e: unknown) => console.warn('us-wishes: a change could not be saved', e));
};

export const dreamRows = (): DreamRow[] => rowsOf(db.list(COLL.dreams), parseDream);
const dreamOf = (id: string): Dream | null => parseDream(db.get(COLL.dreams, id)?.data);
const wishOf = (id: string): Wish | null => parseWish(db.get(COLL.wishes, id)?.data);
const giftOf = (id: string): GiftCard | null => parseGift(db.get(COLL.gifts, id)?.data);
const order = (rows: readonly { id: string; data: { pos: string } }[]): { id: string; pos: string }[] => rows.map((r) => ({ id: r.id, pos: r.data.pos }));

/** Typed or pasted text as titles: one per line, commas left alone. */
export const titlesFrom = (text: string): string[] =>
  splitQuickAdd(text, { commas: false }).map((t) => cleanLine(t, TITLE_MAX)).filter(Boolean).slice(0, PASTE_MAX);

// ── photos ───────────────────────────────────────────────────────────────────────────────────────────────

export const uploadPhoto = async (file: File): Promise<string> => (await blobs.upload(file, { maxEdge: PHOTO_EDGE })).id;
/** After the document that used it has been saved. A photo that is already gone is what we wanted. */
function dropPhoto(id: string | undefined): void {
  if (id) blobs.remove(id).catch(() => undefined);
}

// ── dreams ───────────────────────────────────────────────────────────────────────────────────────────────

export interface DreamInput { title: string; why?: string; cat: DreamCategory }

/** New dreams go on top, in the order given. Resolves with their ids once they are in the local cache. */
export function addDreams(me: MemberId, inputs: readonly DreamInput[]): string[] {
  const at = now();
  const place = placeOnTop(order(liveDreams(dreamRows())), inputs.length);
  const ids = inputs.map(() => newId());
  const ops = inputs.map((d, i) => {
    const why = cleanText(d.why ?? '', WHY_MAX);
    const data: Dream = { v: 1, title: cleanLine(d.title, TITLE_MAX), ...(why ? { why } : {}), cat: d.cat, pos: place.keys[i], by: me, createdAt: at + i, wants: { [me]: at } };
    return setOp(COLL.dreams, ids[i], data);
  });
  background(db.batch([...ops, ...fixOps(COLL.dreams, place)]));
  inputs.forEach(() => moment('wish.added', {}));
  return ids;
}

export async function editDream(me: MemberId, id: string, next: DreamInput): Promise<void> {
  const old = dreamOf(id);
  if (!old) return;
  const title = cleanLine(next.title, TITLE_MAX);
  const why = cleanText(next.why ?? '', WHY_MAX);
  const work: Promise<unknown>[] = [];
  if (title && title !== old.title) work.push(patchKeepingPrev<Dream>(COLL.dreams, id, 'title', title, me));
  if (why !== (old.why ?? '')) work.push(patchKeepingPrev<Dream>(COLL.dreams, id, 'why', why, me));
  if (next.cat !== old.cat || work.length) work.push(db.merge(COLL.dreams, id, { cat: next.cat, editedAt: now() }));
  await Promise.all(work);
  // The scrapbook shows the title too.
  if (title !== old.title) await rekeep(id);
}

export const toggleWant = (me: MemberId, id: string, on: boolean): Promise<unknown> => db.merge(COLL.dreams, id, { wants: { [me]: on ? now() : null } });
export const setSent = (id: string, on: boolean): Promise<unknown> => db.merge(COLL.dreams, id, { sentAt: on ? now() : null });

export function moveDream(shown: readonly { id: string }[], id: string, index: number): void {
  const place = placeAt(order(liveDreams(dreamRows())), shown, id, index);
  background(db.batch([mergeOp(COLL.dreams, id, { pos: place.keys[0] }), ...fixOps(COLL.dreams, place)]));
}

export async function removeDream(me: MemberId, id: string): Promise<void> {
  const d = dreamOf(id);
  await softDelete(COLL.dreams, id, me);
  if (d?.done) await unkeep(dreamRef(id, d.title));
}
export async function restoreDream(id: string): Promise<void> {
  await restore(COLL.dreams, id);
  const d = dreamOf(id);
  const input = d && keepInputOf(id, d);
  if (input) await keep(input);
}

/** Only what is still in the scrapbook is brought up to date: a removed keepsake stays removed. */
async function rekeep(id: string): Promise<void> {
  const d = dreamOf(id);
  const input = d && keepInputOf(id, d);
  if (input && isKept(input.source)) await keep(input);
}

/** My stamp on a dream, first or edited. The photo is already up. */
export async function stampDream(me: MemberId, partner: MemberId | null, name: string, id: string, s: Stamp): Promise<{ first: boolean; pair: boolean }> {
  const old = dreamOf(id);
  if (!old) return { first: false, pair: false };
  const stamp: Stamp = { ...s, line: cleanLine(s.line, LINE_MAX) };
  const first = old.done?.marks[me] === undefined;
  const before = old.done?.sides?.[me];
  await db.merge(COLL.dreams, id, json(stampPatch(old, me, stamp, now())) as { [key: string]: Json });
  const d = dreamOf(id);
  const input = d && keepInputOf(id, d);
  if (!d || !input) return { first, pair: false };
  if (first || isKept(input.source)) {
    await keep(input);
    if (before?.line && !stamp.line) await setMySide(input.source, null);
  }
  if (stamp.photo !== undefined && before?.photo && before.photo !== stamp.photo) dropPhoto(before.photo);
  const theirs = partner !== null && d.done?.marks[partner] !== undefined;
  if (first && partner && !theirs && !isQuiet(input.day, days.today(), QUIET_AFTER_DAYS)) {
    await notify.partner({ feature: FEATURE, kind: 'gift', title: COPY.notify.doneTitle(name), body: COPY.notify.doneBody(d.title), link: link(FEATURE, routes.dream(id)), key: doneKey(id) });
  }
  return { first, pair: theirs };
}
export const doneKey = (id: string): string => `${FEATURE}:done:${id}`;

/** "Not done after all": mine only. My partner's stamp and their part of the keepsake stay. */
export async function unstampDream(me: MemberId, id: string): Promise<void> {
  const old = dreamOf(id);
  const plan = old && unstampPatch(old, me);
  if (!old || !plan) return;
  const ref = dreamRef(id, old.title);
  const photo = old.done?.sides?.[me]?.photo;
  const before = keepInputOf(id, old);
  await db.merge(COLL.dreams, id, json(plan.patch) as { [key: string]: Json });
  if (plan.reopened) {
    // My photo goes for good, so a keepsake brought back from the drawer must not point at it.
    if (photo && before && isKept(ref)) await keep({ ...before, photos: [] });
    await unkeep(ref);
  }
  else {
    await setMySide(ref, null);
    await rekeep(id);
  }
  dropPhoto(photo);
  background(notify.clear(doneKey(id), { who: 'partner' }));
}

/** Two stamps made far apart can leave the keepsake saying only half of it (spec 4.4). */
export async function settleDream(r: DreamRow, kept: Pick<Keepsake, 'by' | 'day'> | undefined): Promise<void> {
  const input = needsSettling(r.data, kept) ? keepInputOf(r.id, r.data) : null;
  if (input && isKept(input.source)) await keep(input);
}

// ── wishes: every owner action stays inside this one collection (spec 4.10) ──────────────────────────────

export interface WishInput { title: string; note?: string; band?: PriceBand | null; where?: string }
const wishFields = (w: WishInput) => ({ title: cleanLine(w.title, TITLE_MAX), note: cleanText(w.note ?? '', WISH_NOTE_MAX) || null, band: w.band ?? null, where: cleanLine(w.where ?? '', WHERE_MAX) || null });
const myWishes = (me: MemberId) => wishesOf(rowsOf(db.list(COLL.wishes), parseWish), me);

export function addWishes(me: MemberId, inputs: readonly WishInput[]): string[] {
  const at = now();
  const place = placeOnTop(order(myWishes(me).all), inputs.length);
  const ids = inputs.map(() => newId());
  const ops = inputs.map((w, i) => {
    const fields = Object.fromEntries(Object.entries(wishFields(w)).filter(([, v]) => v !== null));
    return setOp(COLL.wishes, ids[i], { v: 1, by: me, ...fields, pos: place.keys[i], createdAt: at + i });
  });
  background(db.batch([...ops, ...fixOps(COLL.wishes, place)]));
  inputs.forEach(() => moment('wish.added', {}));
  return ids;
}
/** The owner's change to their own wish; anything else is ignored. */
async function mine(me: MemberId, id: string, patch: Patch): Promise<void> {
  if (wishOf(id)?.by === me) await db.merge(COLL.wishes, id, json(patch) as { [key: string]: Json });
}
export const editWish = (me: MemberId, id: string, w: WishInput): Promise<void> => mine(me, id, { ...wishFields(w), editedAt: now() });
/** False when three others already hint: the screen then offers a swap. */
export function setHint(me: MemberId, id: string, on: boolean, insteadOf?: string): boolean {
  const { open } = myWishes(me);
  if (!open.some((r) => r.id === id)) return true;
  const rest = insteadOf ? open.filter((r) => r.id !== insteadOf) : open;
  if (on && !canHint(rest, id)) return false;
  background(db.batch([...(insteadOf ? [mergeOp(COLL.wishes, insteadOf, { hintAt: null })] : []), mergeOp(COLL.wishes, id, { hintAt: on ? now() : null })]));
  return true;
}
export const gotItMyself = (me: MemberId, id: string): Promise<void> => mine(me, id, { got: { at: now(), how: 'self' }, hintAt: null });
export const wantAgain = (me: MemberId, id: string): Promise<void> => mine(me, id, { got: null });
export function moveWish(me: MemberId, shown: readonly { id: string }[], id: string, index: number): void {
  const place = placeAt(order(myWishes(me).all), shown, id, index);
  background(db.batch([mergeOp(COLL.wishes, id, { pos: place.keys[0] }), ...fixOps(COLL.wishes, place)]));
}
export const removeWish = (me: MemberId, id: string): Promise<void> => softDelete(COLL.wishes, id, me);
/** Three others may hint by now; then this one comes back without its hint. */
export async function restoreWish(me: MemberId, id: string): Promise<void> {
  const { open } = myWishes(me);
  if (wishOf(id)?.hintAt !== undefined && !canHint(open, id)) await mine(me, id, { hintAt: null });
  await restore(COLL.wishes, id);
}

// ── gift cards ───────────────────────────────────────────────────────────────────────────────────────────

export const giftKey = (id: string): string => `${FEATURE}:gift:${id}`;
const giftKeep = (id: string, c: GiftCard) =>
  keep({ kind: 'gift', day: c.day, title: c.title, body: c.thought ?? '', photos: c.photo ? [c.photo] : [], by: c.by, source: giftRef(id, c.title) });

/** The one deliberate share. The card has the idea's id, so a second tap writes the same card. */
export async function showGift(me: MemberId, name: string, id: string, p: Preview): Promise<void> {
  const item = getIdea(id);
  if (!item || item.by !== me) return;
  const again = giftOf(id);
  const at = again && again.deletedAt === undefined ? again.shownAt : now();
  const card = giftCardFrom(p, me, at);
  const wish = item.wishId ? wishOf(item.wishId) : null;
  const ops: BatchOp[] = [setOp(COLL.gifts, id, card), ...givenOps(id, p.day, at)];
  if (item.wishId && wish && wish.deletedAt === undefined && !wish.got) ops.push(mergeOp(COLL.wishes, item.wishId, { got: { at, how: 'gift', giftId: id }, hintAt: null }));
  await db.batch(ops);
  await giftKeep(id, card);
  moment('gift.given', { key: id, about: giftRef(id, card.title), quiet: isQuiet(p.day, days.today(), QUIET_AFTER_DAYS) });
  if (again && again.deletedAt === undefined) return;
  await notify.partner({ feature: FEATURE, kind: 'gift', title: COPY.notify.giftTitle(name), body: COPY.notify.giftBody, link: link(FEATURE, routes.gift(id)), key: giftKey(id) });
}

export async function editGift(me: MemberId, id: string, p: Preview): Promise<void> {
  const old = giftOf(id);
  if (!old || old.by !== me) return;
  await db.merge(COLL.gifts, id, json(giftPatch(p, now())) as { [key: string]: Json });
  const card = giftOf(id);
  if (card && isKept(giftRef(id, card.title))) await giftKeep(id, card);
  if (old.photo && old.photo !== p.photo) dropPhoto(old.photo);
}

export async function takeBackGift(me: MemberId, id: string): Promise<void> {
  const card = giftOf(id);
  if (!card || card.by !== me) return;
  const ref = giftRef(id, card.title);
  await softDelete(COLL.gifts, id, me);
  if (card.photo) {
    // The photo goes for good, so neither the card nor the keepsake may come back pointing at it.
    await db.merge(COLL.gifts, id, { photo: null });
    if (isKept(ref)) await keep({ kind: 'gift', day: card.day, title: card.title, photos: [], by: me, source: ref });
  }
  await unkeep(ref);
  await notify.clear(giftKey(id), { who: 'partner' });
  await setShown(id, null);
  dropPhoto(card.photo);
}
export async function restoreGift(me: MemberId, id: string): Promise<void> {
  const card = giftOf(id);
  if (!card || card.by !== me) return;
  await restore(COLL.gifts, id);
  await giftKeep(id, card);
  await setShown(id, card.shownAt);
}
export const addGiftSide = (id: string, title: string, line: string): Promise<void> => setMySide(giftRef(id, title), cleanSide(line) || null);

// ── housekeeping ─────────────────────────────────────────────────────────────────────────────────────────

/** Things removed long ago go for good, with the photos no keepsake shows any more. */
export async function purgeShared(): Promise<void> {
  const old = <T extends { deletedAt?: number }>(r: { data: T }): boolean => r.data.deletedAt !== undefined && now() - r.data.deletedAt > PRIVATE_PURGE_DAYS * DAY_MS;
  await Promise.all([db.load(COLL.dreams), db.load(COLL.gifts), db.load(COLL.wishes)]);
  const dreams = dreamRows().filter(old);
  const gifts = rowsOf(db.list(COLL.gifts), parseGift).filter(old);
  for (const coll of [COLL.dreams, COLL.wishes, COLL.gifts]) await purgeRemoved(coll);
  for (const r of dreams) {
    if (!db.get(COLL.dreams, r.id) && !isKept(dreamRef(r.id, r.data.title))) Object.values(r.data.done?.sides ?? {}).forEach((s) => dropPhoto(s.photo));
  }
  for (const r of gifts) if (!db.get(COLL.gifts, r.id) && !isKept(giftRef(r.id, r.data.title))) dropPhoto(r.data.photo);
}
