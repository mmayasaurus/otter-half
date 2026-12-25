// Writing down that today's laugh was seen (spec 4.7). Its own file because Home's card needs only this.
import { db } from '@/core/sdk';
import type { LocalDay } from '@/kits/us-common-kit';
import { COLL, type Laugh } from './model';

const marked = new Set<string>();
/** Today's laugh is on a screen. At most once per entry, day and phone; two phones write the same day. */
export function markResurfaced(entry: Pick<Laugh, 'id' | 'lastShown'>, today: LocalDay): void {
  const key = `${entry.id}/${today}`;
  if (entry.lastShown === today || marked.has(key)) return;
  marked.add(key);
  Promise.all([db.merge(COLL.vault, entry.id, { lastShown: today }), db.inc(COLL.vault, entry.id, 'shown', 1)]).catch((e: unknown) => console.error('[us-memories] marking a laugh failed', e));
}
