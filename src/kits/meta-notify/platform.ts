// Everything this kit needs from the app, behind one interface. This is the only file that touches
// `@/core/sdk` and `@/core/services`; tests and the demo page use createFakeRaft() (platform.fake.ts).
import { db, newId, now, session } from '@/core/sdk';
import type { ConnectionState, Member } from '@/core/sdk';
import { activity, deviceZone, notify as service } from '@/core/services';
import type { ActivityPost } from '@/core/services';
import { getFeature } from '@/core/registry';
import { go } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { haptics, sfx } from '@/core/fx';
import type { ServiceKind } from './logic/notice';
import type { ShareResolver } from './types';

export type Person = Pick<Member, 'id' | 'name' | 'color' | 'otter'>;

export interface StoreDoc<T = unknown> {
  id: string;
  data: T;
  /** My write of it has not reached the server yet. */
  pending: boolean;
  /** Who made it. */
  createdBy?: string;
}

export interface ServiceNotice {
  feature: string;
  title: string;
  body?: string;
  link: string;
  kind: ServiceKind;
  key: string;
}

export type Cue = 'toast' | 'sealed' | 'react' | 'cork' | 'boat';

export interface Platform {
  // the Raft
  me(): Person | null;
  partner(): Person | null;
  /** What the couple calls their Raft; '' before it is known. */
  raftName(): string;
  raftCreatedAt(): number;
  subscribeSession(cb: () => void): () => void;
  // time and ids
  now(): number;
  tz(): string;
  newId(): string;
  /** Run once after `ms`. Returns cancel(). */
  later(fn: () => void, ms: number): () => void;
  // documents
  get<T>(coll: string, id: string): StoreDoc<T> | undefined;
  /** Keeps its identity until the collection changes. */
  list<T>(coll: string): readonly StoreDoc<T>[];
  isLoading(coll: string): boolean;
  /** Never rejects and never hangs: offline it settles with what this phone has. */
  load(coll: string): Promise<void>;
  subscribe(coll: string, cb: () => void): () => void;
  merge(coll: string, id: string, patch: object, opts?: { private?: boolean }): Promise<void>;
  set(coll: string, id: string, data: object, opts?: { private?: boolean }): Promise<void>;
  /**
   * Make a private document under an id somebody else may have taken. False when it did not go through: the id is taken
   * (the partner's private document cannot be seen, so nothing else tells), or the server did not answer.
   */
  claim(coll: string, id: string, data: object): Promise<boolean>;
  inc(coll: string, id: string, field: string, by: number): Promise<void>;
  del(coll: string, id: string): Promise<void>;
  // the section 11 services: the store of record
  sendItem(to: 'me' | 'partner', item: ServiceNotice): Promise<string | null>;
  markItemRead(id: string): Promise<void>;
  sweepItems(): Promise<void>;
  postActivity(post: ActivityPost): Promise<string | null>;
  removeActivity(item: { id: string; at: number }): Promise<void>;
  // this phone
  online(): boolean;
  /** Online and nothing is being refreshed. */
  settled(): boolean;
  subscribeOnline(cb: () => void): () => void;
  foreground(): boolean;
  /** Called with false when the app is hidden and true when it is back. */
  onVisibility(cb: (visible: boolean) => void): () => void;
  /** Pathname and query of the current screen. */
  path(): string;
  go(path: string, opts?: { replace?: boolean }): void;
  getPref<T>(key: string, fallback: T): T;
  setPref<T>(key: string, value: T): void;
  cue(kind: Cue): void;
  /** The emoji of a feature, for a notice or moment that brought no icon. */
  featureIcon(moduleId: string): string | null;
  /** Finds the share-level resolver when nobody registered one. Null: every gated post stays private. */
  findShareResolver(): Promise<ShareResolver | null>;
}

/** Longest a call waits for the server before it carries on with this phone's cache. */
const LOAD_LIMIT_MS = 3_000;

// The connection state is only published as a React hook, so ToastHost reports it here (see ConnectionBridge).
let connection: ConnectionState | null = null;
const connectionSubs = new Set<() => void>();

export function reportConnection(next: ConnectionState): void {
  if (connection?.online === next.online && connection.syncing === next.syncing) return;
  connection = next;
  for (const cb of [...connectionSubs]) cb();
}

const hasWindow = typeof window !== 'undefined' && typeof document !== 'undefined';
const deviceOnline = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

function playCue(kind: Cue): void {
  if (kind === 'toast') {
    sfx.tone(660, 0.09, { attack: 0.01, volume: 0.4 });
    sfx.tone(880, 0.09, { attack: 0.01, volume: 0.4, delay: 0.1 });
    haptics.light();
  } else if (kind === 'sealed' || kind === 'cork') {
    sfx.play('pop', { volume: 0.7 });
    sfx.tone(300, 0.06, { volume: 0.4, delay: 0.04, slideTo: 180 });
    if (kind === 'sealed') haptics.light();
  } else if (kind === 'react') {
    sfx.play('pop', { volume: 0.5, pitch: 1.4 });
    haptics.tap();
  } else {
    sfx.play('whoosh', { volume: 0.35 });
  }
}

export const livePlatform: Platform = {
  me: () => session.get().me,
  partner: () => session.get().partner,
  raftName: () => session.get().space?.name ?? '',
  raftCreatedAt: () => session.get().space?.createdAt ?? 0,
  subscribeSession: (cb) => session.subscribe(cb),

  now,
  tz: () => deviceZone(),
  newId,
  later(fn, ms) {
    const timer = setTimeout(fn, Math.min(Math.max(0, ms), 2_000_000_000));
    return () => clearTimeout(timer);
  },

  get: <T>(coll: string, id: string) => db.get<T>(coll, id),
  list: <T>(coll: string) => db.list<T>(coll),
  isLoading: (coll) => db.isLoading(coll),
  async load(coll) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, LOAD_LIMIT_MS);
    });
    try {
      await Promise.race([db.load(coll).catch(() => undefined), limit]);
    } finally {
      clearTimeout(timer);
    }
  },
  subscribe: (coll, cb) => db.subscribe(coll, cb),
  async merge(coll, id, patch, opts) {
    await db.merge(coll, id, patch, opts);
  },
  async set(coll, id, data, opts) {
    await db.set(coll, id, data, opts);
  },
  async claim(coll, id, data) {
    try {
      await db.set(coll, id, data, { private: true, ifRev: 0 });
      return true;
    } catch {
      return false; // the caller has another id; if that write fails too, its error is the one to report
    }
  },
  async inc(coll, id, field, by) {
    await db.inc(coll, id, field, by);
  },
  del: (coll, id) => db.del(coll, id),

  sendItem: (to, item) => (to === 'me' ? service.me(item) : service.partner(item)),
  markItemRead: (id) => service.markRead(id),
  async sweepItems() {
    await service.sweep();
  },
  postActivity: (post) => activity.post(post),
  removeActivity: (item) => activity.remove(item),

  online: () => (connection ? connection.online : deviceOnline()),
  settled: () => (connection ? connection.online && !connection.syncing : false),
  subscribeOnline(cb) {
    connectionSubs.add(cb);
    if (hasWindow) {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
    }
    return () => {
      connectionSubs.delete(cb);
      if (hasWindow) {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      }
    };
  },
  foreground: () => !hasWindow || document.visibilityState === 'visible',
  onVisibility(cb) {
    if (!hasWindow) return () => undefined;
    const on = (): void => cb(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  },
  path: () => (hasWindow ? window.location.pathname + window.location.search : '/'),
  go,
  getPref,
  setPref,
  cue: playCue,
  featureIcon: (moduleId) => getFeature(moduleId)?.icon ?? null,
  async findShareResolver() {
    try {
      const consent = await import('@/core/consent');
      return consent.partnerMaySee as ShareResolver;
    } catch {
      return null; // the Locker is not part of this build: gated posts stay private
    }
  },
};
