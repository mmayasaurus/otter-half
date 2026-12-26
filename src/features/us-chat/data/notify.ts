// Sender-side notifications: always one item per burst, never a growing pile (spec 4.14).
import { db } from '@/core/sdk';
import { link } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { notify } from '@/core/services';
import { COLL, FEATURE, maxId } from '../model';
import type { EarMode, Msg, SharedCursor } from '../model';
import { earLabel } from '../content/ear';
import { t } from '../content/copy';
import { notifyCount } from '../logic/cursor';
import { notifyTitle, previewOf } from '../logic/preview';
import { labels, partnerInThread, people, warm } from './env';
import { loadedMessages } from './thread';

const INBOX = 'core.inbox';
export const newKey = (recipient: string): string => `us-chat:new:${recipient}`;
export const earKey = (speaker: string): string => `us-chat:ear:${speaker}`;

/** The partner's one Chat item, as their inbox holds it (docs/api/services.md, "Documents"). */
async function theirItem(key: string, partnerId: string): Promise<{ readAt: number | null } | null> {
  await warm(INBOX);
  const doc = db.list<{ to?: string; key?: string | null; readAt?: number | null }>(INBOX).find((d) => d.data?.to === partnerId && d.data.key === key);
  return doc ? { readAt: doc.data.readAt ?? null } : null;
}

/** Bring the partner's one Chat item up to date. `sent` stands in when no thread is loaded (home widget). */
export async function refreshNotice(sent?: Msg): Promise<void> {
  const { me, partner } = people();
  if (!partner || partnerInThread()) return;
  await warm(COLL.cursors);
  const cursor = db.get<SharedCursor>(COLL.cursors, partner.id)?.data;
  const messages = loadedMessages();
  let seen = cursor?.seen;
  if (cursor?.shareSeen === false) {
    // Seen is off, so their place is not known. Reading the thread does put the inbox item away: when there is none
    // left, this message starts a new burst, and nothing before it is counted again.
    const key = `us-chat.burst.${me.id}`;
    const item = sent ? await theirItem(newKey(partner.id), partner.id) : null;
    if (sent && (!item || item.readAt !== null)) setPref(key, messages.findLast((x) => x.by === me.id && x.id < sent.id)?.id ?? '');
    seen = maxId(seen, getPref<string>(key, ''));
  }
  let { n, latest } = notifyCount(messages, me.id, seen);
  if (n === 0 && sent) {
    n = 1;
    latest = sent;
  }
  if (n === 0 || !latest) {
    await notify.clear(newKey(partner.id));
    return;
  }
  const peek = cursor?.preview !== false && !latest.d.inEar;
  await notify.partner({
    feature: FEATURE, kind: 'gift', key: newKey(partner.id), title: notifyTitle(me.name, n), link: link(FEATURE, '/'),
    ...(peek ? { body: previewOf(latest.d, labels) } : {}),
  });
}

/**
 * After an unsend. An item they have not read yet is brought up to date. One they have read is removed, because it may
 * hold the words. Nothing is ever announced here: with Seen off this phone cannot tell what they have already read, and
 * a message that goes away must not ring.
 */
export async function takeBackNotice(): Promise<void> {
  const { partner } = people();
  if (!partner) return;
  const key = newKey(partner.id);
  const item = await theirItem(key, partner.id);
  if (!item) return;
  if (item.readAt !== null || partnerInThread()) await notify.clear(key);
  else await refreshNotice();
}

export async function announceEar(mode: EarMode): Promise<void> {
  const { me } = people();
  await notify.partner({
    feature: FEATURE, kind: 'gift', key: earKey(me.id), title: t('ear.notifyTitle', { name: me.name }),
    body: earLabel(mode), link: link(FEATURE, '/'),
  });
}
