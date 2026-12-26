// Every write this module makes (spec section 4). Plain optimistic writes everywhere, except the squeeze record.
import { ConflictError, OfflineError, blobs, db, newId, now, type BatchOp, type Json, type Member } from '@/core/sdk';
import { day, notify, type InboxItem } from '@/core/services';
import { getPref, setPref } from '@/core/prefs';
import { link } from '@/core/nav';
import { rng } from '@/core/gamekit';
import { canHandoff, clearSky, handoff, hasMoment, keep, moment, refKey, setSky, unkeep, type Sky, type SkyInput } from '@/kits/us-common-kit';
import { ANSWERS, CARE, RIPPLES, fill, ordinal } from './catalog';
import { COLL, FEATURE, NOTE_MAX, PREF_SKY_NOTIFIED } from './constants';
import { cleanHours, deviceTz, minutesOfDay, planDelivery, safeTz, scheduledId } from './delivery';
import { canAnswer, canTakeBack, coolingDown, laneOf, newestNoted, pruneList, seenKey, seenPatch, staleRippleLinks } from './ripples';
import { printRef, rippleRef, squeezeDayRef, squeezeMilestoneRef, winRef } from './refs';
import { canNotifySky, hoursUntilReset, isQuietSend, tidy } from './sky';
import { milestonesCrossed, myOpenPrints, pressMoment, printsToEvict } from './squeeze';
import type {
  AnimId, AnswerKind, BuiltinKind, CheerKind, CustomRipple, HelpTag, MemberId, PawPrint, Ripple, Row, SeenDoc, SqueezeRecord, Totals, Win, WinSize,
} from './types';
import { cleanMore, cleanWinText, firstLine, firstQuestion, replyPatch, trophyVariant } from './wins';

export interface Pair {
  me: Member;
  partner: Member | null;
}

function report(what: string, error: unknown): void {
  console.warn(`${FEATURE}: ${what} failed`, error);
}
/** The change is already on screen; the queue carries it to the Raft. Failures are logged, never thrown. */
export function background(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => report(what, error));
}
const json = (value: object): Json => value as unknown as Json;
const count = (field: keyof Totals, by = 1): void => background(`counting ${field}`, db.inc(COLL.state, 'totals', field, by));

export function rowsOf<T>(coll: string): Row<T>[] {
  return db.list<T>(coll).filter((d) => d.data && !d.locked).map((d) => ({ id: d.id, data: d.data, pending: d.pending }));
}

// ── notifications (spec 7.2) ─────────────────────────────────────────────────────────────────────────────
export const noteKey = {
  ripple: (from: MemberId): string => `us-ripples:ripple:${from}`,
  answer: (from: MemberId): string => `us-ripples:answer:${from}`,
  win: (id: string): string => `us-ripples:win:${id}`,
  winReply: (id: string): string => `us-ripples:win-reply:${id}`,
  winMore: (id: string): string => `us-ripples:win-more:${id}`,
  print: (from: MemberId): string => `us-ripples:print:${from}`,
  pressed: (id: string): string => `us-ripples:pressed:${id}`,
  /** sent by the kit's `setSky` */
  sky: (from: MemberId): string => `us-sky:${from}`,
};

/** A key replaces the item that carried it, so an absent partner never finds a pile. */
function tell(key: string, title: string, sub: string, body?: string): void {
  background('telling the partner', notify.partner({ feature: FEATURE, kind: 'gift', title, ...(body ? { body } : {}), link: link(FEATURE, sub), key }));
}

// ── ripples ──────────────────────────────────────────────────────────────────────────────────────────────
export type SendWhat =
  | { kind: Exclude<BuiltinKind, 'look'> }
  | { kind: 'look'; photo: { id: string; w: number; h: number }; note?: string }
  | { kind: 'custom'; slot: 1 | 2; custom: CustomRipple }
  | { kind: 'care'; help: HelpTag };

export type SendResult =
  | { ok: true; id: string; ripple: Ripple }
  | { ok: false; reason: 'cooldown' | 'no-partner' }
  | { ok: false; reason: 'already'; kind: 'morning' | 'night' };

function snapshot(what: SendWhat): Pick<Ripple, 'kind' | 'label' | 'emoji' | 'anim' | 'slot' | 'care'> {
  if (what.kind === 'custom') return { kind: 'custom', label: what.custom.label, emoji: what.custom.emoji, anim: what.custom.anim, slot: what.slot };
  if (what.kind === 'care') {
    const care = CARE[what.help];
    return { kind: 'care', label: care.label, emoji: care.emoji, anim: care.anim, care: what.help };
  }
  const def = RIPPLES[what.kind];
  return { kind: what.kind, label: def.label, emoji: def.emoji, anim: def.anim };
}

export function sendRipple({ me, partner }: Pair, what: SendWhat, ctx: { partnerSky: Sky | null; partnerTz?: string; partnerHours?: unknown }): SendResult {
  if (!partner) return { ok: false, reason: 'no-partner' };
  const at = now();
  const base = snapshot(what);
  if (coolingDown(rowsOf<Ripple>(COLL.ripples), me.id, laneOf(base), at)) return { ok: false, reason: 'cooldown' };

  const ripple: Ripple = { from: me.id, to: partner.id, ...base, at };
  let id = newId();
  if (what.kind === 'morning' || what.kind === 'night') {
    const plan = planDelivery(what.kind, at, safeTz(ctx.partnerTz, deviceTz()), cleanHours(ctx.partnerHours));
    id = scheduledId(what.kind, me.id, plan.day);
    if (db.get(COLL.ripples, id)) return { ok: false, reason: 'already', kind: what.kind };
    if (plan.deliverAt != null) ripple.deliverAt = plan.deliverAt;
  }
  if (what.kind === 'look') {
    ripple.photo = what.photo;
    const note = tidy(what.note, NOTE_MAX);
    if (note) ripple.note = note;
  }
  const quiet = isQuietSend(base, ctx.partnerSky, at);
  if (quiet) ripple.quiet = true;

  background('sending a ripple', db.set(COLL.ripples, id, json(ripple)));
  count('ripples');
  moment('ripple.sent', { about: rippleRef(id, ripple) });
  if (!quiet && ripple.deliverAt == null) {
    tell(noteKey.ripple(me.id), `${me.name} sent a ripple: ${ripple.label} ${ripple.emoji}`, `/ripple/${id}`, ripple.note);
  }
  return { ok: true, id, ripple };
}

export function takeBack(row: Row<Ripple>, me: Member): boolean {
  const ripple = db.get<Ripple>(COLL.ripples, row.id)?.data;
  if (!ripple || !canTakeBack(ripple, me.id, now())) return false;
  const noted = newestNoted(rowsOf<Ripple>(COLL.ripples), me.id) === row.id;
  background('taking a ripple back', db.del(COLL.ripples, row.id));
  if (ripple.photo && !ripple.kept) background('removing its photo', blobs.remove(ripple.photo.id));
  if (noted) background('clearing its note', notify.clear(noteKey.ripple(me.id)));
  return true;
}

export function setNote(id: string, note: string): void {
  background('adding a few words', db.merge(COLL.ripples, id, { note: tidy(note, NOTE_MAX) ?? null }));
}

export function answerRipple({ me, partner }: Pair, row: Row<Ripple>, kind: AnswerKind): boolean {
  const ripple = db.get<Ripple>(COLL.ripples, row.id)?.data;
  const at = now();
  if (!ripple || !partner || !canAnswer(ripple, me.id, at)) return false;
  writeAnswer(me, row.id, ripple, kind, at);
  if (kind === 'chat') openChat(row.id, ripple);
  return true;
}

function writeAnswer(me: Member, id: string, ripple: Ripple, kind: AnswerKind, at: number): void {
  background('answering', db.merge(COLL.ripples, id, { answer: { kind, at } }));
  count('answers');
  moment('ripple.answered', { about: rippleRef(id, ripple) });
  markSeen(me.id, [seenKey.ripple(id)]);
  tell(noteKey.answer(me.id), fill(ANSWERS[kind].sender, { name: me.name }), `/ripple/${id}`);
}

/** "Wave back" on the drifted bundle: one wave, on its newest ripple only. */
export function waveAtBundle({ me }: Pair, newest: Row<Ripple>): void {
  if (!newest.data.answer) writeAnswer(me, newest.id, newest.data, 'wave', now());
}

export const canChat = (): boolean => canHandoff('us-chat');
export function openChat(id: string, ripple: Ripple): void {
  handoff({ to: 'us-chat', action: 'compose', draft: { share: rippleRef(id, ripple) } });
}

export async function keepPhoto(row: Row<Ripple>): Promise<boolean> {
  const { photo, at, from, note } = row.data;
  if (!photo) return false;
  const kept = await keep({ day: day.key(at), kind: 'memory', title: note ?? 'Look at this', photos: [photo.id], by: from, source: rippleRef(row.id, row.data) });
  if (kept.ok) background('marking the photo as kept', db.merge(COLL.ripples, row.id, { kept: true }));
  return kept.ok;
}

// ── custom slots ─────────────────────────────────────────────────────────────────────────────────────────
export const slotId = (slot: 1 | 2): string => `slot-${slot}`;
export function saveCustom(me: Member, slot: 1 | 2, c: { emoji: string; label: string; anim: AnimId }): void {
  const doc: CustomRipple = { ...c, updatedBy: me.id, updatedAt: now() };
  background('saving a custom ripple', db.set(COLL.custom, slotId(slot), json(doc)));
}
export function clearCustom(slot: 1 | 2): void {
  background('clearing a custom ripple', db.del(COLL.custom, slotId(slot)));
}

// ── the private landed map ───────────────────────────────────────────────────────────────────────────────
export function markSeen(me: MemberId, keys: readonly string[], opts: { pinned?: ReadonlySet<string>; restamp?: boolean } = {}): void {
  const id = `seen.${me}`;
  const current = db.get<SeenDoc>(COLL.state, id)?.data?.ids ?? {};
  const patch = seenPatch(current, keys, now(), opts.pinned, opts.restamp);
  if (patch) background('remembering what landed', db.merge(COLL.state, id, patch, { private: true }));
}

// ── housekeeping ─────────────────────────────────────────────────────────────────────────────────────────
let pruned = false;
/** Once per app session: old ripples, squeeze records and pressed prints go; photos nobody kept go with them. */
export function pruneOnce(): void {
  if (pruned) return;
  pruned = true;
  background('tidying up', prune());
}
async function prune(): Promise<void> {
  // The Pond draws no squeeze records, so nothing else has loaded them here.
  await Promise.all([COLL.ripples, COLL.squeezes, COLL.prints].map((coll) => db.load(coll)));
  const list = pruneList({ ripples: rowsOf(COLL.ripples), squeezes: rowsOf(COLL.squeezes), prints: rowsOf(COLL.prints) }, now());
  const del = (coll: string, ids: string[]): BatchOp[] => ids.map((id) => ({ op: 'del', coll, id }));
  const ops = [...del(COLL.ripples, list.ripples), ...del(COLL.squeezes, list.squeezes), ...del(COLL.prints, list.prints)];
  if (ops.length > 0) await db.batch(ops);
  for (const id of list.blobs) background('tidying up a photo', blobs.remove(id));
}

/** My inbox items that this screen answers by being open. A key ending in '*' matches by its beginning. */
export function inboxDone(items: readonly InboxItem[], keys: readonly string[], ripples: Row<Ripple>[] | null): string[] {
  const mine = items.filter((i) => i.feature === FEATURE);
  const done = [...keys, ...(ripples ? staleRippleLinks(mine, ripples, now()) : [])];
  const hit = (key: string): boolean => done.some((d) => (d.endsWith('*') ? key.startsWith(d.slice(0, -1)) : key === d));
  return mine.filter((i) => i.key && hit(i.key)).map((i) => i.id);
}

// ── skies ────────────────────────────────────────────────────────────────────────────────────────────────
export function saveSky({ partner }: Pair, sky: SkyInput, tellPartner: boolean): void {
  const at = now();
  const announce = tellPartner && partner != null && canNotifySky(getPref(PREF_SKY_NOTIFIED, 0), at);
  if (announce) setPref(PREF_SKY_NOTIFIED, at);
  background('setting a sky', setSky(sky, { hours: hoursUntilReset(at, deviceTz()), tell: announce }));
}
export function dropSky(me: Member): void {
  background('clearing a sky', clearSky());
  background('clearing its note', notify.clear(noteKey.sky(me.id)));
}

// ── Good Tide ────────────────────────────────────────────────────────────────────────────────────────────
function keepWin(id: string, win: Win): void {
  const body = win.more ? `${win.text}\n\n${win.more.text}` : win.text;
  background('keeping a win', keep({ day: win.day, kind: 'win', title: firstLine(win.text, 80), body, by: win.by, source: winRef(id, win.text) }));
}

export function shareWin({ me, partner }: Pair, text: string, size: WinSize): { id: string; win: Win } {
  const id = newId();
  const win: Win = { by: me.id, at: now(), day: day.today(), text: cleanWinText(text), size, trophy: trophyVariant(id, rng) };
  background('sharing a win', db.set(COLL.wins, id, json(win)));
  count('wins');
  keepWin(id, win);
  moment('win.shared', { about: winRef(id, win.text) });
  if (partner) tell(noteKey.win(id), `${me.name} has a win to share`, `/win/${id}`);
  return { id, win };
}

export function editWin(row: Row<Win>, text: string, size: WinSize): void {
  const next = { text: cleanWinText(text), size };
  background('editing a win', db.merge(COLL.wins, row.id, next));
  keepWin(row.id, { ...row.data, ...next });
}
export function removeWin(row: Row<Win>): void {
  background('removing a win', db.merge(COLL.wins, row.id, { deletedAt: now() }));
  background('removing its keepsake', unkeep(winRef(row.id, row.data.text)));
  background('clearing its note', notify.clear(noteKey.win(row.id)));
}

/** First reply, or a question added to it later. True when it was the first. */
export function replyToWin({ me }: Pair, row: Row<Win>, input: { cheer: CheerKind; asks: string[]; ask?: string; text?: string }): boolean {
  const existing = db.get<Win>(COLL.wins, row.id)?.data?.reply;
  const patch = replyPatch(existing, me.id, now(), input);
  background('celebrating a win', db.merge(COLL.wins, row.id, { reply: patch as unknown as Json }));
  const reply = { asks: [], ...existing, ...patch };
  tell(noteKey.winReply(row.id), `${me.name} is celebrating your win`, `/win/${row.id}`, firstQuestion(reply));
  if (existing) return false;
  count('cheers');
  moment('win.cheered', { about: winRef(row.id, row.data.text) });
  return true;
}

export function tellTheRest({ me }: Pair, row: Row<Win>, text: string): void {
  const more = { text: cleanMore(text), at: now() };
  background('telling the rest', db.merge(COLL.wins, row.id, { more }));
  keepWin(row.id, { ...row.data, more });
  tell(noteKey.winMore(row.id), `${me.name} told the rest of the story`, `/win/${row.id}`);
}

// ── Squeeze ──────────────────────────────────────────────────────────────────────────────────────────────
/** One more squeeze in the Raft's total, and any milestone it reaches. */
function addSqueeze(): void {
  const before = db.get<Totals>(COLL.state, 'totals')?.data?.squeezes ?? 0;
  count('squeezes');
  for (const n of milestonesCrossed(before, before + 1)) moment('squeeze.milestone', { about: squeezeMilestoneRef(n), text: ordinal(n) });
}
/** A squeeze that counts as holding paws today: the reward is granted once per Raft day. True for the day's first. */
function countTogether(dayKey: string): boolean {
  const about = squeezeDayRef(dayKey);
  const first = !hasMoment('squeeze.together', refKey(about));
  addSqueeze();
  moment('squeeze.together', { about });
  return first;
}

/**
 * Records a completed live squeeze. Both phones try to create the same document and exactly one succeeds;
 * resolves true on that phone, which alone counts it.
 */
export async function recordSqueeze(sid: string, linkAt: number, dayKey: string): Promise<{ won: boolean; first: boolean }> {
  const record: SqueezeRecord = { linkAt, day: dayKey, secs: 3 };
  try {
    await db.set(COLL.squeezes, sid, json(record), { ifRev: 0 });
  } catch (error) {
    if (error instanceof ConflictError) return { won: false, first: false };
    if (!(error instanceof OfflineError)) {
      report('recording a squeeze', error);
      return { won: false, first: false };
    }
    background('recording a squeeze', db.set(COLL.squeezes, sid, json(record)));
  }
  return { won: true, first: countTogether(dayKey) };
}

/** The link ended after `secs`: keep the longer of the two phones' readings; the recorder adds it to the total. */
export function endSqueeze(sid: string, secs: number, won: boolean): void {
  const stored = db.get<SqueezeRecord>(COLL.squeezes, sid)?.data;
  if (stored && secs > stored.secs) background('timing a squeeze', db.merge(COLL.squeezes, sid, { secs }));
  if (won) count('holdSecs', secs);
}

/** Leaves a warm print; my oldest unpressed one makes room when there are three. Returns true when it did. */
export function leavePrint({ me, partner }: Pair, dayKey: string): boolean {
  if (!partner) return false;
  const evict = printsToEvict(rowsOf<PawPrint>(COLL.prints), me.id);
  const id = newId();
  const print: PawPrint = { from: me.id, to: partner.id, leftAt: now(), day: dayKey };
  background('leaving a paw print', db.batch([
    ...evict.map((old): BatchOp => ({ op: 'del', coll: COLL.prints, id: old })),
    { op: 'set', coll: COLL.prints, id, data: json(print) },
  ]));
  count('prints');
  moment('ripple.sent', { about: printRef(id) });
  tell(noteKey.print(me.id), `${me.name} left a warm paw print`, `/print/${id}`);
  return evict.length > 0;
}

/** Completes a hold against a print the partner left. True when it was the day's first squeeze. */
export function pressPrint({ me }: Pair, id: string, today: string): boolean {
  const print = db.get<PawPrint>(COLL.prints, id)?.data;
  if (!print || print.pressedAt != null) return false;
  background('pressing a paw print', db.merge(COLL.prints, id, { pressedAt: now(), pressedBy: me.id }));
  let first = false;
  if (pressMoment(print.day, today) === 'together') first = countTogether(print.day);
  else {
    addSqueeze();
    moment('ripple.answered', { about: printRef(id) });
  }
  tell(noteKey.pressed(id), `${me.name} pressed your paw print`, '/squeeze');
  return first;
}
export function takeBackPrint(me: Member, id: string): void {
  const noted = myOpenPrints(rowsOf<PawPrint>(COLL.prints), me.id).at(-1)?.id === id;
  background('taking a print back', db.del(COLL.prints, id));
  if (noted) background('clearing its note', notify.clear(noteKey.print(me.id)));
}

/** Minutes after midnight on this phone's clock. */
export const localMinutes = (ts: number): number => minutesOfDay(ts, deviceTz());
