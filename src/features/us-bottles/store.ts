// Everything Bottle Notes writes. Bottles go through the seal kit; rewards and counters through moment().
// Rule of the house: every effect the writer could notice sits behind `told`. Never log or announce a body.
import { link } from '@/core/nav';
import { db, newId, now, session } from '@/core/sdk';
import { day, notify } from '@/core/services';
import { isKept, keep, moment, unkeep, type KeyDate } from '@/kits/us-common-kit';
import { sealEnvelope, tellSenderNow, unsendEnvelope, type Envelope } from '@/kits/us-seal-kit';
import { NOTICE, say } from './copy';
import {
  cleanCondition, condOk, defaultLabel, draftFromBottle, dueReadyNotices, metaFor, ruleFor, trimTo, validateDraft, wantsSurprise, type DraftProblem, type SealCtx,
} from './logic';
import {
  DRAFTS, FEATURE, LABELS, LIMITS, MARKS, NOTES, metaOf, noteRef, routes,
  type Bottle, type BottleBody, type BottleDraft, type DraftRule, type LabelIdea, type LetterMark, type NoticeMark,
} from './model';
import { clockIn } from './time';

type Patch<T> = { [K in keyof T]?: T[K] | null };

const names = (): { me: string; name: string; myId: string; partnerId?: string } => {
  const s = session.get();
  return { me: s.me?.name ?? 'Your partner', name: s.partner?.name ?? 'your partner', myId: s.me?.id ?? '', partnerId: s.partner?.id };
};
/** Background work whose failure must not undo what the person just did. The SDK queues writes, so this is rare. */
export function quietly(work: Promise<unknown>): void {
  void work.catch(() => undefined);
}
const lean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;

// ------------------------------------------------------------------------------------------------- drafts

export async function createDraft(data: Partial<BottleDraft> & Pick<BottleDraft, 'paper'>): Promise<string> {
  const id = newId();
  await db.set<BottleDraft>(DRAFTS, id, lean({ v: 1, text: '', touchedAt: now(), ...data } as BottleDraft), { private: true });
  return id;
}
/** Patches a draft that exists. Never creates one, so a draft can never lack its private flag. */
export async function writeDraft(id: string, patch: Patch<BottleDraft>): Promise<boolean> {
  if (!db.get(DRAFTS, id)) return false;
  await db.merge(DRAFTS, id, { ...patch, touchedAt: now() });
  return true;
}
export const deleteDraft = (id: string): Promise<unknown> => db.del(DRAFTS, id);

const NO_RULE = { day: null, time: null, zone: null, surprise: null, keyDateId: null, cond: null };
/** A merge keeps old keys, so a changed choice says which ones are gone. */
export const rulePatch = (rule: DraftRule): Patch<BottleDraft> => ({ rule: { ...NO_RULE, ...rule } as unknown as DraftRule });

// ------------------------------------------------------------------------------------------------ notices

const noticeKey = {
  fresh: (id: string) => `${FEATURE}:new:${id}`,
  ready: (id: string) => `${FEATURE}:ready:${id}`,
  opened: (id: string) => `${FEATURE}:opened:${id}`,
  when: (writer: string, dayKey: string) => `${FEATURE}:when:${writer}:${dayKey}`,
};
export { noticeKey };

export async function send(o: { title: string; body: string; path: string; key: string }): Promise<void> {
  await notify.partner({ feature: FEATURE, kind: 'gift', title: o.title, body: o.body, link: link(FEATURE, o.path), key: o.key });
}

const busyNotices = new Set<string>();
/** Runs `work` once ever per slot, across my devices. The inbox forgets an item as soon as the reader clears it.
 *  My id is part of the mark's: a day or a capsule is the same slot for both of us, and the server refuses a private
 *  document whose id my partner has already used. */
export async function noticeOnce(slot: string, work: () => Promise<void>): Promise<boolean> {
  const { me, partner } = session.get();
  if (!me || !partner) return false;
  const id = `n.${slot}.${me.id}`;
  if (busyNotices.has(id)) return false;
  busyNotices.add(id);
  try {
    await db.load(MARKS);
    if (db.get(MARKS, id)) return false;
    await db.set<NoticeMark>(MARKS, id, { v: 1, notedAt: now() }, { private: true });
    await work();
    return true;
  } finally {
    busyNotices.delete(id);
  }
}
/** Forgets notes about notices that can no longer be due. Openings are remembered: a letter told late must not count twice. */
export async function tidyNotices(): Promise<void> {
  await db.load(MARKS);
  const old = db.list<Partial<NoticeMark>>(MARKS)
    .filter((d) => d.id.startsWith('n.') && !d.id.startsWith('n.opened.') && typeof d.data?.notedAt === 'number' && now() - d.data.notedAt > LIMITS.removedMs + LIMITS.readyWindowMs);
  if (old.length) await db.batch(old.slice(0, 50).map((d) => ({ op: 'del' as const, coll: MARKS, id: d.id })));
}

/** Bottles of mine that have become openable: my phone is the one that can say so (spec 4.11). */
export async function runReadyNotices(sent: Bottle[], readerTz: string): Promise<void> {
  const { me } = names();
  for (const e of dueReadyNotices(sent, now(), readerTz)) {
    const surprise = metaOf(e).su === true;
    await noticeOnce(`ready.${e.id}`, () => send({
      title: say(surprise ? NOTICE.left : NOTICE.ready, { me }), body: say(surprise ? NOTICE.bodyNow : NOTICE.bodyFrom, { me }),
      path: routes.note(e.id), key: noticeKey.ready(e.id),
    }));
  }
}

export function clearNotices(ids: string[]): void {
  for (const id of ids) {
    quietly(notify.clear(noticeKey.fresh(id)));
    quietly(notify.clear(noticeKey.ready(id)));
  }
}

async function announceCorked(id: string, draft: BottleDraft): Promise<void> {
  const { me, myId } = names();
  const rk = draft.rule?.rk ?? 'now';
  if (wantsSurprise(draft.rule)) return;
  const title = say(draft.re ? NOTICE.back : NOTICE.left, { me });
  if (rk === 'when' && !draft.re) {
    const today = day.today();
    await noticeOnce(`when.${today}`, () => send({ title, body: NOTICE.bodyWhen, path: routes.bay, key: noticeKey.when(myId, today) }));
    return;
  }
  const body = rk === 'now' ? NOTICE.bodyNow : rk === 'when' ? NOTICE.bodyWhen : NOTICE.bodyDay;
  await send({ title, body, path: rk === 'now' ? routes.note(id) : routes.bay, key: noticeKey.fresh(id) });
}

// ------------------------------------------------------------------------------------------------ corking

export function bodyOf(draft: BottleDraft): BottleBody {
  return lean({ v: 1, text: draft.text.trimEnd(), paper: draft.paper, photo: draft.photo ? lean(draft.photo) : undefined, from: draft.from ?? undefined, re: draft.re ?? undefined });
}

export type SealResult = { ok: true; id: string } | { ok: false; problem: DraftProblem };
/** Corks a draft (spec 4.5). Nothing is written when the draft does not pass. */
export async function sealNote(draftId: string, draft: BottleDraft, ctx: SealCtx): Promise<SealResult> {
  const problem = validateDraft(draft, ctx);
  if (problem) return { ok: false, problem };
  const rule = ruleFor(draft, ctx);
  if (!rule) return { ok: false, problem: 'no-rule' };
  const label = defaultLabel(draft, ctx);
  const id = await sealEnvelope(NOTES, { label, rule, body: bodyOf(draft), meta: metaFor(draft, ctx), hideUntilOpenable: wantsSurprise(draft.rule) });
  await deleteDraft(draftId);
  moment('bottle.sent', { about: noteRef(id, label) });
  quietly(announceCorked(id, draft));
  return { ok: true, id };
}

/** My own bottle back into a draft. The draft exists before the bottle goes, so nothing can be lost. */
export async function takeBack(e: Bottle, o: { myTz: string; keyDates: KeyDate[] }): Promise<{ draftId: string; afterOpen: boolean }> {
  const draftId = await createDraft(draftFromBottle(e, { now: now(), clockIn, ...o }));
  const result = await unsendEnvelope(NOTES, e.id);
  clearNotices([e.id]);
  return { draftId, afterOpen: result === 'removed-after-open' };
}

// ------------------------------------------------------------------------------------------------- opening

/** The writer knows: count it once, and for an open-when bottle tell them. Safe to call again and again. */
export async function announceOpened(e: Bottle): Promise<void> {
  if (e.mine) return;
  await noticeOnce(`opened.${e.id}`, async () => {
    moment('bottle.opened', { about: noteRef(e.id, e.label) });
    if (e.rule.type !== 'reader-choice') return;
    const { me } = names();
    await send({ title: say(NOTICE.opened, { me }), body: NOTICE.bodyOpened, path: routes.note(e.id), key: noticeKey.opened(e.id) });
  });
}
/** After the ceremony. A private opening touches nothing but my own inbox. */
export async function onOpened(e: Bottle, told: boolean): Promise<void> {
  clearNotices([e.id]);
  if (told) await announceOpened(e);
}
export async function tellLater(e: Bottle): Promise<void> {
  await tellSenderNow(NOTES, e.id);
  await announceOpened(e);
}

// ---------------------------------------------------------------------------------------- keep and remove

export async function keepLetter(e: Bottle): Promise<boolean> {
  const photo = e.body?.photo;
  const result = await keep({
    kind: 'letter', day: day.key(e.openedAt ?? now()), title: e.label, by: e.from, source: noteRef(e.id, e.label), ...(photo ? { photos: [photo.id] } : {}),
  });
  return result.ok;
}
export const unkeepLetter = (e: Pick<Envelope<unknown>, 'id' | 'label'>): Promise<void> => unkeep(noteRef(e.id, e.label));

async function writeMark(id: string, removedAt: number | null): Promise<void> {
  await db.load(MARKS);
  if (db.get(MARKS, id)) await db.merge(MARKS, id, { removedAt });
  else if (removedAt !== null) await db.set<LetterMark>(MARKS, id, { v: 1, removedAt }, { private: true });
}
/** Takes a letter out of my tin. Resolves to a function that puts everything back. */
export async function removeLetter(e: Bottle): Promise<() => Promise<void>> {
  const kept = isKept(noteRef(e.id, e.label));
  await writeMark(e.id, now());
  if (kept) await unkeepLetter(e);
  return async () => {
    await restoreLetter(e.id);
    if (kept) await keepLetter(e);
  };
}
export const restoreLetter = (id: string): Promise<void> => writeMark(id, null);

// -------------------------------------------------------------------------------------------------- ideas

export async function addIdea(o: { text: string; starter?: string; wish?: boolean }): Promise<boolean> {
  const text = cleanCondition(o.text);
  if (!condOk(text)) return false;
  const starter = trimTo(o.starter ?? '', LIMITS.ideaStarter);
  await db.add<LabelIdea>(LABELS, lean({
    v: 1, text, starter: starter || undefined, by: names().myId, wish: o.wish ? true : undefined, at: now(),
  } as LabelIdea));
  return true;
}
export const removeIdea = (id: string): Promise<unknown> => db.merge(LABELS, id, { deletedAt: now() });

