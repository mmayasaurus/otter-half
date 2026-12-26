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

export async function sendToPartner(n: OutgoingNotice): Promise<void> {
  const { notify } = await import('@/core/notify');
  await notify.send({ ...n, to: 'partner', cls: 'partner', moduleId: 'meta-settings', actionable: false });
}

/** App news for my own phones; it waits in my inbox and never rings on its own. */
export async function sendToMe(me: string, n: OutgoingNotice): Promise<void> {
  const { notify } = await import('@/core/notify');
  await notify.send({ ...n, to: me, cls: 'app', moduleId: 'meta-settings', actionable: false });
}

/** Quietly withdraws a notice nobody has to act on any more. */
export async function withdrawNotice(tag: string): Promise<void> {
  const { notify } = await import('@/core/notify');
  await notify.resolve(tag);
}

export async function postToFeed(post: FeedPost): Promise<void> {
  const { feed } = await import('@/core/feed');
  await feed.post(post);
}
