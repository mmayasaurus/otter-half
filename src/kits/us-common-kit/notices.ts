// Taking back a line the kit put in the partner's inbox. notify.clear(key) empties both inboxes, so it would also
// delete the partner's words waiting for me under the same key; this removes only what I sent.
import { notify, type NotifyOptions } from '@/core/services';
import type { People } from './ctx';
import { cached, local } from './platform';

const SENT = 'sentNotices';
const SENT_MAX = 60;
type Sent = Record<string, string>;

/** Tell the partner, and remember which inbox line it became. */
export async function announce(p: People, o: NotifyOptions & { key: string }): Promise<void> {
  const id = await notify.partner(o);
  if (!id) return;
  const { [o.key]: _old, ...others } = local.get<Sent>(SENT, p.tag, {});
  local.set(SENT, p.tag, Object.fromEntries([...Object.entries(others), [o.key, id]].slice(-SENT_MAX)));
}

/**
 * Remove my line. When another of my phones sent it, its id is not known here: then both inboxes are cleared, but only
 * if `nothingForMe` says that no words of the partner's are waiting for me under the same key.
 */
export async function withdraw(p: People, key: string, nothingForMe: boolean): Promise<void> {
  const { [key]: id, ...others } = local.get<Sent>(SENT, p.tag, {});
  if (!id) {
    if (nothingForMe) await notify.clear(key);
    return;
  }
  local.set(SENT, p.tag, others);
  await cached('core.inbox'); // dismiss() only knows what this phone has read
  await notify.dismiss(id);
}
