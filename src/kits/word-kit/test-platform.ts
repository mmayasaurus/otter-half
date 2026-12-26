// For this kit's own unit tests: a fake server with any number of phones, each with its own Platform.
import { ConflictError, OfflineError } from '@/core/sdk';
import type { Doc, Member, Session, WriteOpts } from '@/core/sdk';
import type { ActivityPost, GrantRequest, NotifyOptions } from '@/core/services';
import type { Platform } from './platform';

interface ServerState {
  docs: Map<string, Doc>;
  phones: Set<() => void>;
  paid: Set<string>;
  posted: Set<string>;
  /** Notices lying in someone's inbox, by collapse key. */
  inbox: Map<string, NotifyOptions>;
  /** When each nudge key last went out; the service lets one an hour through. */
  nudged: Map<string, number>;
  clock: number;
}

export const NUDGE_EVERY_MS = 3_600_000;

export function makeServer(clock = 1_000_000_000): ServerState {
  return { docs: new Map(), phones: new Set(), paid: new Set(), posted: new Set(), inbox: new Map(), nudged: new Map(), clock };
}

export interface FakePhone {
  platform: Platform;
  online: boolean;
  /** The next conditional write reaches the server, but its answer gets lost. */
  loseNextAnswer: boolean;
  grants: GrantRequest[];
  /** The notices that went out, not the ones the service held back. */
  notices: NotifyOptions[];
  cleared: string[];
  posts: ActivityPost[];
  /** Device-local storage; share it to simulate a reload. */
  storage: Map<string, unknown>;
  setSession(next: Partial<Session>): void;
}

const member = (id: string, name: string): Member => ({ id, name }) as Member;
export const ROBIN = member('m-robin', 'Robin');
export const SAM = member('m-sam', 'Sam');

export function makePhone(
  server: ServerState,
  me: Member,
  partner: Member | null,
  storage: Map<string, unknown> = new Map(),
): FakePhone {
  const signedIn: Session = { status: 'ready', space: { id: 'raft' } as Session['space'], me, partner };
  let session = signedIn;
  const watchers = new Map<string, Set<() => void>>();
  const sessionWatchers = new Set<() => void>();
  const key = (coll: string, id: string): string => `${coll}/${id}`;
  server.phones.add(() => watchers.forEach((set) => set.forEach((cb) => cb())));
  const broadcast = (): void => server.phones.forEach((notify) => notify());

  const phone: FakePhone = {
    online: true,
    loseNextAnswer: false,
    grants: [],
    notices: [],
    cleared: [],
    posts: [],
    storage,
    setSession(next) {
      session = { ...session, ...next };
      sessionWatchers.forEach((cb) => cb());
    },
    platform: {
      db: {
        get: (coll, id) => server.docs.get(key(coll, id)),
        list: (coll) => [...server.docs.values()].filter((doc) => doc.coll === coll),
        load: async () => {
          if (session.status !== 'ready') throw new Error('Not signed in');
        },
        refresh: async () => phone.online,
        set: async (coll: string, id: string, data: unknown, opts?: WriteOpts) => {
          await Promise.resolve();
          const old = server.docs.get(key(coll, id));
          if (opts?.ifRev !== undefined) {
            if (!phone.online) throw new OfflineError();
            if ((old?.rev ?? 0) !== opts.ifRev) throw new ConflictError();
          }
          const at = server.clock;
          const doc = {
            coll, id, data, rev: (old?.rev ?? 0) + 1, createdAt: old?.createdAt ?? at, createdBy: old?.createdBy ?? me.id,
            updatedAt: at, updatedBy: me.id, private: false, locked: false, pending: false,
          } as Doc;
          server.docs.set(key(coll, id), doc);
          broadcast();
          if (phone.loseNextAnswer) {
            phone.loseNextAnswer = false;
            throw new OfflineError();
          }
          return doc;
        },
        del: async (coll, id) => {
          server.docs.delete(key(coll, id));
          broadcast();
        },
        subscribe(coll, cb) {
          const set = watchers.get(coll) ?? new Set();
          watchers.set(coll, set.add(cb));
          return () => {
            set.delete(cb);
          };
        },
      },
      session: {
        get: () => session,
        subscribe(cb) {
          sessionWatchers.add(cb);
          return () => {
            sessionWatchers.delete(cb);
          };
        },
      },
      now: () => server.clock,
      rewards: {
        grant: async (request) => {
          const duplicate = request.key !== undefined && server.paid.has(request.key);
          if (request.key) server.paid.add(request.key);
          if (!duplicate) phone.grants.push(request);
          return { shells: 0, pearls: 0, xp: 0, duplicate, capped: false, queued: false, levelUp: null };
        },
      },
      notify: {
        partner: async (options) => {
          const noticeKey = options.key ?? '';
          await Promise.resolve();
          if (server.clock - (server.nudged.get(noticeKey) ?? -Infinity) < NUDGE_EVERY_MS) return null;
          server.nudged.set(noticeKey, server.clock);
          server.inbox.set(noticeKey, options);
          phone.notices.push(options);
          return 'notice';
        },
        clear: async (noticeKey) => {
          if (server.inbox.delete(noticeKey)) phone.cleared.push(noticeKey);
        },
      },
      activity: {
        post: async (post) => {
          if (post.key && server.posted.has(post.key)) return null;
          if (post.key) server.posted.add(post.key);
          phone.posts.push(post);
          return 'post';
        },
      },
      local: {
        get: async (name) => structuredClone(storage.get(name)),
        set: async (name, value) => {
          storage.set(name, structuredClone(value));
        },
      },
    },
  };
  return phone;
}
