// Documents of the Compass: names, readers and writers. No React here; the hooks are in stores.ts.
import { addDays, localDay } from '@/core/days';
import { getPref, setPref } from '@/core/prefs';
import { db, now, session, OfflineError, type BatchOp, type Doc } from '@/core/sdk';
import { clip, fill, pick } from '@/core/copy';
import { sheetLink } from './features';
import { resolveInviteNotice, sendInviteNotice } from './ports';
import { STRINGS, t, type HubStringKey } from './strings';
import type { HubFeature, HubInvite, HubMe, HubOpened, HubPin, HubTally, InviteWhen, QueuedAnswers } from './types';

export const PINS = 'meta-hub.pins';
export const INVITES = 'meta-hub.invites';
export const OPENED = 'meta-hub.opened';
export const ME = 'meta-hub.me';
export const TALLY = 'meta-hub.tally';
const RAFT = 'raft';
export const ANSWERS_PREF = 'hub.answers';
export const NO_ANSWERS: QueuedAnswers = {};

export const MAX_PINS = 6;
export const MAX_RECENTS = 8;
export const REINVITE_MS = 10 * 60_000;
export const INVITES_PER_DAY = 5;
export const JUST_NOW_MS = 60_000;
const NOTICE_TITLE_MAX = 60;

/** Document id; read the member and feature from the data, never by splitting this. */
export const ownId = (memberId: string, featureId: string): string => `${memberId}.${featureId}`;
const myId = (): string => {
  const { me } = session.get();
  if (!me) throw new Error('The Compass needs a signed-in member');
  return me.id;
};

// ---- pins ------------------------------------------------------------------------------------------------

export interface PinView {
  ids: string[];
  ours: string[];
  partner: string[];
  /** My visible pins beyond the newest six (two devices raced). */
  extra: string[];
}

const newestFirst = (a: HubPin, b: HubPin): number => b.at - a.at || (a.featureId < b.featureId ? -1 : 1);

export function pinView(docs: readonly Doc<HubPin>[], meId: string, partnerId: string | null, visible: ReadonlySet<string>): PinView {
  const of = (member: string): HubPin[] =>
    docs.map((d) => d.data).filter((p) => p?.memberId === member && visible.has(p.featureId)).sort(newestFirst);
  const mine = of(meId);
  const theirs = partnerId ? of(partnerId).slice(0, MAX_PINS) : [];
  const kept = mine.slice(0, MAX_PINS);
  const ours = kept
    .flatMap((p) => {
      const other = theirs.find((q) => q.featureId === p.featureId);
      return other ? [{ ...p, at: Math.max(p.at, other.at) }] : [];
    })
    .sort(newestFirst);
  const ids = (list: HubPin[]): string[] => list.map((p) => p.featureId);
  return { ids: ids(kept), ours: ids(ours), partner: ids(theirs), extra: ids(mine.slice(MAX_PINS)) };
}

/** Applies a pin, an unpin or a swap, and trims leftovers from a race between two devices. */
export async function writePins(add: string | null, remove: readonly string[]): Promise<void> {
  const memberId = myId();
  const ops: BatchOp[] = remove.map((id) => ({ op: 'del', coll: PINS, id: ownId(memberId, id) }));
  if (add) ops.push({ op: 'set', coll: PINS, id: ownId(memberId, add), data: { memberId, featureId: add, at: now() } });
  await db.batch(ops);
}

/** Remembers the largest size Our shelf has reached. */
export async function noteOurShelf(size: number): Promise<void> {
  if (size === 0) return;
  await db.load(TALLY);
  if (size > (db.get<HubTally>(TALLY, RAFT)?.data?.ourShelf ?? 0)) await db.merge(TALLY, RAFT, { ourShelf: size });
}

export async function noteSurpriseTaken(): Promise<void> {
  await db.inc(TALLY, RAFT, 'surprisesTaken', 1);
}

// ---- private: opens and me -------------------------------------------------------------------------------

/** Private. The merge comes first so that the document is created private; the count then adds up across devices. */
export async function recordOpen(featureId: string): Promise<void> {
  const id = ownId(myId(), featureId);
  const at = now();
  await db.load(OPENED);
  const first = db.get<HubOpened>(OPENED, id)?.data?.first;
  await db.batch([
    { op: 'merge', coll: OPENED, id, patch: { featureId, last: at, ...(first ? {} : { first: at }) }, opts: { private: true } },
    { op: 'inc', coll: OPENED, id, field: 'n', by: 1 },
  ]);
}

export function recentIds(docs: readonly Doc<HubOpened>[], hiddenBefore: number, visible: ReadonlySet<string>): string[] {
  return docs
    .map((d) => d.data)
    .filter((o) => o && o.last > hiddenBefore && visible.has(o.featureId))
    .sort((a, b) => b.last - a.last)
    .slice(0, MAX_RECENTS)
    .map((o) => o.featureId);
}

export async function patchMe(patch: Partial<Omit<HubMe, 'seen'>>): Promise<void> {
  await db.merge(ME, myId(), patch, { private: true });
}

const STOP = Symbol('nothing to write');

/**
 * Notes when I first saw each feature. Compare-and-set, so a second phone with an empty cache cannot mistake
 * itself for a first run: the server's copy wins and is read again. Does nothing while offline.
 */
export async function noteSeen(featureIds: readonly string[]): Promise<void> {
  const cached = db.get<HubMe>(ME, myId())?.data?.seen;
  if (cached && featureIds.every((id) => id in cached)) return;
  try {
    await db.update<HubMe>(
      ME,
      myId(),
      (cur) => {
        const missing = featureIds.filter((id) => !(id in (cur?.seen ?? {})));
        if (cur?.seen && missing.length === 0) throw STOP;
        // Day 0 is 0 for everything: nothing is "new" when everything is.
        const at = cur?.seen ? now() : 0;
        return { ...cur, seen: { ...cur?.seen, ...Object.fromEntries(missing.map((id) => [id, at])) } };
      },
      { private: true },
    );
  } catch (err) {
    if (err !== STOP && !(err instanceof OfflineError)) throw err;
  }
}

// ---- invites ---------------------------------------------------------------------------------------------

/** My own invite documents also count today's sends, so that inviting to one thing over and over adds up. */
export type StoredInvite = HubInvite & { today?: number };

export function isShown(invite: HubInvite, meId: string, answers: QueuedAnswers, day: string): boolean {
  if (invite.to !== meId || invite.state !== 'open' || answers[invite.id]?.at === invite.at) return false;
  const sent = localDay(undefined, invite.at);
  return sent === day || sent === addDays(day, -1);
}

export function sentOn(docs: readonly Doc<StoredInvite>[], meId: string, day: string): number {
  return docs
    .map((d) => d.data)
    .filter((i) => i?.from === meId && localDay(undefined, i.at) === day)
    .reduce((sum, i) => sum + (i.today ?? 1), 0);
}

export function inviteNotice(feature: Pick<HubFeature, 'title'>, invite: Pick<HubInvite, 'id' | 'n' | 'when'>, me: string): { title: string; body: string } {
  const keys = [1, 2, 3, 4].map((i) => `invite.line.${invite.when}.${i}` as HubStringKey);
  const vars = { me: clip(me, 24), title: feature.title };
  // Split first, then fill: a name can never move the line break.
  const [title, body] = STRINGS[pick(keys, `${invite.id}|${invite.n}`)].split('\n').map((part) => fill(part, vars));
  if (Array.from(title).length <= NOTICE_TITLE_MAX) return { title, body };
  return { title: t('invite.long.head', vars), body: t('invite.long.line', { ...vars, line: body }) };
}

export async function sendInvite(feature: HubFeature, when: InviteWhen): Promise<boolean> {
  const { me, partner } = session.get();
  if (!me || !partner) return false;
  await db.load(INVITES);
  const id = ownId(me.id, feature.id);
  const before = db.get<StoredInvite>(INVITES, id)?.data;
  const at = now();
  const day = localDay(undefined, at);
  if (before && at - before.at < REINVITE_MS) return false;
  if (sentOn(db.list<StoredInvite>(INVITES), me.id, day) >= INVITES_PER_DAY) return false;
  const again = before && localDay(undefined, before.at) === day;
  const invite: StoredInvite = {
    id, from: me.id, to: partner.id, featureId: feature.id, when, at, n: (before?.n ?? 0) + 1, state: 'open',
    today: again ? (before.today ?? 1) + 1 : 1,
  };
  await db.set(INVITES, id, invite);
  await sendInviteNotice({ featureId: feature.id, icon: feature.icon, link: sheetLink(feature.id, id), ...inviteNotice(feature, invite, me.name) });
  return true;
}

const readAnswers = (): QueuedAnswers => getPref(ANSWERS_PREF, NO_ANSWERS);
function forget(inviteId: string, at: number): void {
  const { [inviteId]: gone, ...rest } = readAnswers();
  if (gone?.at === at) setPref(ANSWERS_PREF, rest);
}

/** Answers one invite on the server. `fresher`: joining may land on a newer re-send of the same invite. */
async function deliver(inviteId: string, a: { at: number; how: 'joined' | 'later' }, fresher: boolean): Promise<void> {
  try {
    await db.update<HubInvite>(INVITES, inviteId, (cur) => {
      if (!cur || cur.state !== 'open' || (cur.at !== a.at && !fresher)) throw STOP;
      return { ...cur, state: a.how, answeredAt: now() };
    });
  } catch (err) {
    // STOP: there is nothing left to answer. Offline or refused, the answer stays in the queue, and HubRuntime
    // sends it again at the next connection.
    if (err === STOP) forget(inviteId, a.at);
    return;
  }
  forget(inviteId, a.at);
  if (a.how === 'joined') await db.inc(TALLY, RAFT, 'invitesJoined', 1);
}

/**
 * Answers an invite to me. The answer goes into the device's queue first, so the banner hides at once and an
 * answer given at sea is not lost. "Not now" is silent for the sender.
 */
export async function answerInvite(invite: HubInvite, how: 'joined' | 'later'): Promise<void> {
  const answer = { at: invite.at, how };
  setPref(ANSWERS_PREF, { ...readAnswers(), [invite.id]: answer });
  const mine = db.get<HubInvite>(INVITES, ownId(myId(), invite.featureId));
  // We had both invited each other: joining one settles the other, and the bottle it sent.
  const crossed = how === 'joined' && mine?.data?.state === 'open';
  const jobs = [deliver(invite.id, answer, how === 'joined'), resolveInviteNotice(invite.featureId, crossed ? 'both' : 'me')];
  if (crossed) jobs.push(db.merge(INVITES, mine.id, { state: 'joined', answeredAt: now() }).then(() => undefined));
  await Promise.all(jobs);
}

/** Sends the answers given while offline. An answer to an invite that has since been re-sent is dropped. */
export async function flushAnswers(): Promise<void> {
  for (const [id, answer] of Object.entries(readAnswers())) await deliver(id, answer, false);
}
