// The engine bound to the real SDK and services. Everything with a side effect in the kit goes through here.
import { link } from '@/core/nav';
import { ConflictError, OfflineError, db, newId, now, session } from '@/core/sdk';
import { activity, notify, rewards, stats } from '@/core/services';
import { createEngine } from './engine';

function named(err: unknown, name: string): boolean {
  return err instanceof Error && err.name === name;
}

export const engine = createEngine({
  db,
  now,
  newId,
  // The name check keeps this working across hot-reloaded module copies.
  isConflict: (err) => err instanceof ConflictError || named(err, 'ConflictError'),
  isOffline: (err) => err instanceof OfflineError || named(err, 'OfflineError'),
  notify: { partner: (n) => notify.partner(n), clear: (key) => notify.clear(key), me: (n) => notify.me(n) },
  nameOf: (memberId) => session.get().space?.members.find((m) => m.id === memberId)?.name,
  stats: { record: (feature, entry) => stats.record(feature, entry) },
  rewards: { grant: (g) => rewards.grant(g) },
  activity: { post: (p) => activity.post(p) },
  link,
});
