// Other kits the Locker talks to outside a screen. All of them are reached on first use, never at start-up: half
// the app imports `@/core/consent`, so a static import here would tie every screen to every kit.
import type { FeedPost } from '../types';

export interface OutgoingNotice {
  kind: 'consent.open' | 'consent.invite' | 'raft.left' | 'raft.back' | 'device.joined' | 'device.key';
  title: string;
  body?: string;
  link: string;
  tag: string;
  sealed: boolean;
  icon?: string;
}

/** Settles once every notice to my partner so far is written, so that a withdrawal can never overtake its notice. */
let sending: Promise<unknown> = Promise.resolve();

export function sendToPartner(n: OutgoingNotice): Promise<void> {
  const sent = import('@/core/notify').then(async ({ notify }) => {
    await notify.send({ ...n, to: 'partner', cls: 'partner', moduleId: 'meta-settings', actionable: false });
  });
  sending = Promise.allSettled([sending, sent]);
  return sent;
}

/** App news for my own phones; it waits in my inbox and never rings on its own. */
export async function sendToMe(me: string, n: OutgoingNotice): Promise<void> {
  const { notify } = await import('@/core/notify');
  await notify.send({ ...n, to: me, cls: 'app', moduleId: 'meta-settings', actionable: false });
}

/**
 * Takes a notice out of one inbox as if it had never come. `notify.resolve` would leave the row there with a tick and,
 * for a sealed one, with its words in plain sight. The tag is the item's key in the inbox service.
 */
export async function withdrawNotice(tag: string, who: 'me' | 'partner'): Promise<void> {
  await sending;
  const { notify } = await import('@/core/services');
  await notify.clear(tag, { who });
}

export async function postToFeed(post: FeedPost): Promise<void> {
  const { feed } = await import('@/core/feed');
  await feed.post(post);
}
