// The environment the app runs in: the data layer, the clock, presence, this phone's storage and the platform.
import { connection, db, newId, now, session, setPresence } from '@/core/sdk';
import type { Presence } from '@/core/sdk';
import { createContentPort } from './content';
import type { Env, PartnerPresence, Person } from './env';
import { platform } from './platform';

const person = (m: { id: string; name: string } | null): Person | null => (m ? { id: m.id, name: m.name } : null);

/**
 * The partner's presence outside React. The data layer only offers it as a hook, so the hooks that need it copy what
 * they see in here (`useFollowPresence`); everything else in the kit reads this.
 */
export const partnerPresence = (() => {
  let value: PartnerPresence = { online: false, state: {} };
  const listeners = new Set<() => void>();
  return {
    get: (): PartnerPresence => value,
    follow(p: Presence): void {
      if (p.online === value.online && p.state === value.state) return;
      value = { online: p.online, state: p.state };
      for (const cb of [...listeners]) cb();
    },
    subscribe(cb: () => void): () => void {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
  };
})();

export function createRealEnv(): Env {
  return {
    db, now, newId,
    crew: () => {
      const { me, partner } = session.get();
      return { me: person(me), partner: person(partner) };
    },
    onCrew: (cb) => session.subscribe(cb),
    presence: {
      partner: partnerPresence.get,
      subscribe: partnerPresence.subscribe,
      set: (patch) => setPresence(patch),
    },
    online: () => connection.get().online,
    onOnline(cb) {
      let was = connection.get().online;
      return connection.subscribe(() => {
        const is = connection.get().online;
        const back = is && !was;
        was = is;
        if (back) cb();
      });
    },
    after(ms, fn) {
      const timer = setTimeout(fn, ms);
      return () => clearTimeout(timer);
    },
    port: platform,
    content: createContentPort(),
    device: {
      get(key) {
        try { return localStorage.getItem(key); } catch { return null; }
      },
      set(key, value) {
        try { localStorage.setItem(key, value); } catch { /* a full or blocked store only means one replay more */ }
      },
    },
  };
}
