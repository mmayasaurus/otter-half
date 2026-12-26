// Sending, editing, unsending, reacting. Plain optimistic writes only: everything here works offline and
// nothing compares revisions (spec 4.2, 4.5, 4.6, 4.7).
import { blobs, db, newId, now } from '@/core/sdk';
import type { BatchOp } from '@/core/sdk';
import { day } from '@/core/services';
import { getPref, setPref } from '@/core/prefs';
import { moment, sendWave, unkeep } from '@/kits/us-common-kit';
import type { UsRef } from '@/kits/us-common-kit';
import { CHAT_REF, COLL, FEATURE, TOTALS_ID, messageRefId, pinId } from '../model';
import type { ChatMessage, EarPin, Msg, PhotoRef, QuickTapId, ReplyRef, Totals } from '../model';
import { anyActive } from '../logic/ear';
import { unsendPatch } from '../logic/edit';
import { completesExchange } from '../logic/exchange';
import { chatDay, monthKey } from '../logic/months';
import { cleanText, snippetOf } from '../logic/preview';
import { EMPTY_QUOTE, honestQuote, staleQuotes } from '../logic/quotes';
import { background, isOnline, labels, people, warm } from './env';
import { refreshNotice, takeBackNotice } from './notify';
import { loadedMessages, threadStore } from './thread';

/** Ids of messages this phone sent in this session, for "it's back in the box" when one is refused. */
const sentHere = new Set<string>();
export const wasSentHere = (id: string): boolean => sentHere.has(id);

export function earOpen(): boolean {
  const { me, partner } = people();
  const pins = [me.id, partner?.id].map((id) => (id ? db.get<EarPin>(COLL.pins, pinId(id))?.data : null));
  return anyActive(pins, now());
}

type Body = Omit<ChatMessage, 'v' | 'at'>;

/** Write one message and everything that follows from it. `quiet` skips the inbox item (a wave carries its own). */
export async function post(body: Body, o: { quiet?: boolean } = {}): Promise<Msg> {
  const { me, partner } = people();
  if (partner) await warm(COLL.pins);
  const at = now();
  const id = newId();
  const m = monthKey(at);
  const d: ChatMessage = { v: 1, at, ...body };
  // The original may have been unsent while the answer was being written or waited in the outbox.
  if (d.replyTo) d.replyTo = honestQuote(d.replyTo, db.get<ChatMessage>(COLL.messages(d.replyTo.m), d.replyTo.id)?.data);
  if (!d.inEar && d.kind !== 'ear' && partner && earOpen()) d.inEar = true;
  sentHere.add(id);
  await db.set(COLL.messages(m), id, d);
  const msg: Msg = { id, m, by: me.id, pending: true, d };
  background('counting a message', count(msg));
  if (!o.quiet) background('telling your partner', refreshNotice(msg));
  if (partner) background('noting an exchange', exchange(msg));
  return msg;
}

/** Raft totals only ever go up; there is never a per-person number (spec 7). */
async function count(msg: Msg): Promise<void> {
  const ops: BatchOp[] = [{ op: 'inc', coll: COLL.meta, id: TOTALS_ID, field: 'messages', by: 1 }];
  const photos = msg.d.photos?.length ?? 0;
  if (photos) ops.push({ op: 'inc', coll: COLL.meta, id: TOTALS_ID, field: 'photos', by: photos });
  await db.load(COLL.meta);
  if (db.get<Totals>(COLL.meta, TOTALS_ID)?.data?.firstAt == null) {
    const oldest = loadedMessages()[0]?.d.at ?? msg.d.at;
    ops.push({ op: 'merge', coll: COLL.meta, id: TOTALS_ID, patch: { firstAt: Math.min(oldest, msg.d.at) } });
  }
  await db.batch(ops);
}

/** The single, silent reward: the first exchange of a chat day (spec 4.15). */
async function exchange(msg: Msg): Promise<void> {
  const { me } = people();
  await db.load(COLL.meta);
  const last = db.get<Totals>(COLL.meta, TOTALS_ID)?.data?.lastExchangeDay;
  const theirs = loadedMessages().filter((x) => x.by !== me.id);
  if (!completesExchange({ at: msg.d.at, kind: msg.d.kind }, theirs, last)) return;
  const id = chatDay(msg.d.at);
  await db.merge(COLL.meta, TOTALS_ID, { lastExchangeDay: id });
  await moment('chat.exchange', { key: id });
}

export interface Outgoing { text: string; share?: UsRef | null; replyTo?: ReplyRef | null }

/** Text, or a shared object with optional words. Returns null when there is nothing to send. */
export async function sendWords({ text, share, replyTo }: Outgoing): Promise<Msg | null> {
  const clean = cleanText(text);
  if (!clean && !share) return null;
  return post({
    kind: share ? 'share' : 'text',
    ...(clean ? { text: clean } : {}), ...(share ? { share } : {}), ...(replyTo ? { replyTo } : {}),
  });
}

export function sendSticker(sticker: string, replyTo?: ReplyRef | null): Promise<Msg> {
  return post({ kind: 'sticker', sticker, ...(replyTo ? { replyTo } : {}) });
}

export function sendPhotos(photos: PhotoRef[], text: string | undefined, replyTo: ReplyRef | undefined, inEar: boolean): Promise<Msg> {
  return post({ kind: 'photo', photos, ...(text ? { text } : {}), ...(replyTo ? { replyTo } : {}), ...(inEar ? { inEar: true } : {}) });
}

/** One tap, one message. A wave also goes out as a ping while the domain's daily cap allows it. */
export async function sendTap(tap: QuickTapId, replyTo?: ReplyRef | null): Promise<{ quietWave: boolean }> {
  const { me, partner } = people();
  let carried = false;
  let quietWave = false;
  if (tap === 'wave' && partner) {
    // The message goes out whatever becomes of the ping.
    const result = await sendWave('wave', CHAT_REF).catch((error: unknown) => {
      console.warn('us-chat: a wave could not go out as a ping', error);
      return 'too-soon' as const;
    });
    // 'too-soon' (one wave an hour) and 'cap-reached' go out as an ordinary message with the ordinary notice.
    carried = result === 'sent' || result === 'held-for-quiet-hours';
    if (result === 'cap-reached') {
      const key = `us-chat.quietWave.${me.id}`;
      const today = day.today();
      quietWave = getPref<string>(key, '') !== today;
      if (quietWave) setPref(key, today);
    }
  }
  await post({ kind: 'tap', tap, ...(replyTo ? { replyTo } : {}) }, { quiet: carried });
  return { quietWave };
}

export function replyRef(msg: Msg): ReplyRef {
  const thumb = msg.d.photos?.[0]?.thumb;
  return { m: msg.m, id: msg.id, by: msg.by, kind: msg.d.kind, snippet: snippetOf(msg.d, labels), ...(thumb ? { thumb } : {}) };
}

export async function setReaction(msg: Msg, emoji: string | null): Promise<void> {
  const { me } = people();
  await db.merge(COLL.messages(msg.m), msg.id, { rx: { [me.id]: emoji } });
}

export async function saveEdit(msg: Msg, text: string): Promise<void> {
  const clean = cleanText(text);
  if (clean === (msg.d.text ?? '')) return;
  await db.merge(COLL.messages(msg.m), msg.id, { text: clean || null, editedAt: now() });
}

export const messageRef = (msg: Pick<Msg, 'm' | 'id'>, title: string): UsRef => ({
  module: FEATURE, kind: 'message', id: messageRefId(msg.m, msg.id), title, emoji: '💬',
});

/** Soft delete for both, then tidy up what quoted it, stored it or announced it. */
export async function unsend(msg: Msg): Promise<void> {
  const { me } = people();
  const { photos, kind } = msg.d;
  await db.merge(COLL.messages(msg.m), msg.id, unsendPatch(now()));

  scrubQuotes();
  if (photos?.length && isOnline()) {
    background('removing photos', Promise.all(photos.flatMap((p) => [blobs.remove(p.id), blobs.remove(p.thumb)])));
  }
  background('letting go of a keepsake', unkeep(messageRef(msg, 'Message')));
  if (kind === 'ear') {
    const pin = db.get<EarPin>(COLL.pins, pinId(me.id))?.data;
    if (pin && pin.marker.id === msg.id && pin.endedAt === undefined) {
      background('closing an ear', db.merge(COLL.pins, pinId(me.id), { endedAt: now() }));
    }
  }
  background('updating the notice', takeBackNotice());
}

const scrubbed = new Set<string>();
/**
 * Take unsent words out of every loaded reply that quotes them. Runs after an unsend and whenever messages come in: a
 * reply written on a phone that had not heard of the unsend yet arrives with the words still in it.
 */
export function scrubQuotes(): void {
  const store = threadStore();
  const stale = staleQuotes(store.getView().messages, (id) => store.get(id)).filter((q) => !scrubbed.has(q.id)).slice(0, 100);
  if (!stale.length) return;
  stale.forEach((q) => scrubbed.add(q.id));
  background('clearing quotes', db.batch(stale.map((q): BatchOp => ({
    op: 'merge', coll: COLL.messages(q.m), id: q.id, patch: { replyTo: { ...EMPTY_QUOTE } },
  }))).catch((error: unknown) => {
    stale.forEach((q) => scrubbed.delete(q.id));
    throw error;
  }));
}

/** A late edit from my other device must not bring an unsent message back. */
export function healUnsent(msg: Msg): void {
  background('keeping a message unsent', db.merge(COLL.messages(msg.m), msg.id, unsendPatch(msg.d.unsentAt ?? now())));
}

