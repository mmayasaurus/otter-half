// Sender-side notifications: always one item per burst, never a growing pile (spec 4.14).
import { db } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify } from '@/core/services';
import { COLL, FEATURE } from '../model';
import type { EarMode, Msg, SharedCursor } from '../model';
import { earLabel } from '../content/ear';
import { t } from '../content/copy';
import { notifyCount } from '../logic/cursor';
import { notifyTitle, previewOf } from '../logic/preview';
import { labels, partnerInThread, people, warm } from './env';
import { loadedMessages } from './thread';

export const newKey = (recipient: string): string => `us-chat:new:${recipient}`;
export const earKey = (speaker: string): string => `us-chat:ear:${speaker}`;

/** Bring the partner's one Chat item up to date. `sent` stands in when no thread is loaded (home widget). */
export async function refreshNotice(sent?: Msg): Promise<void> {
  const { me, partner } = people();
  if (!partner || partnerInThread()) return;
  await warm(COLL.cursors);
  const cursor = db.get<SharedCursor>(COLL.cursors, partner.id)?.data;
  let { n, latest } = notifyCount(loadedMessages(), me.id, cursor?.seen);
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

export async function announceEar(mode: EarMode): Promise<void> {
  const { me } = people();
  await notify.partner({
    feature: FEATURE, kind: 'gift', key: earKey(me.id), title: t('ear.notifyTitle', { name: me.name }),
    body: earLabel(mode), link: link(FEATURE, '/'),
  });
}
