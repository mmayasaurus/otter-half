// The environment the app runs in: the data layer, the clock, presence, this phone's storage and the platform.
import { connection, db, newId, now, presence, session, setPresence } from '@/core/sdk';
import { createContentPort } from './content';
import type { Env, Person } from './env';
import { platform } from './platform';

const person = (m: { id: string; name: string } | null): Person | null => (m ? { id: m.id, name: m.name } : null);

export function createRealEnv(): Env {
  return {
    db, now, newId,
    crew: () => {
      const { me, partner } = session.get();
      return { me: person(me), partner: person(partner) };
    },
    onCrew: (cb) => session.subscribe(cb),
    presence: {
      partner: () => presence.get(),
      subscribe: (cb) => presence.subscribe(cb),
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
