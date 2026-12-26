// The slice of the platform the kit's two stores need, as a value: the real modules by default, fakes in tests.
import { get, set } from 'idb-keyval';
import { db, now, session } from '@/core/sdk';
import type { Doc, Session, WriteOpts } from '@/core/sdk';
import { activity, notify, rewards } from '@/core/services';
import type { ActivityPost, GrantReceipt, GrantRequest, NotifyOptions } from '@/core/services';

export interface Platform {
  db: {
    get(coll: string, id: string): Doc | undefined;
    list(coll: string): Doc[];
    load(coll: string): Promise<void>;
    /** Resolves true when the cache now holds everything the server has. */
    refresh(coll: string): Promise<boolean>;
    set(coll: string, id: string, data: unknown, opts?: WriteOpts): Promise<Doc>;
    del(coll: string, id: string): Promise<void>;
    subscribe(coll: string, cb: () => void): () => void;
  };
  session: { get(): Session; subscribe(cb: () => void): () => void };
  now(): number;
  rewards: { grant(request: GrantRequest): Promise<GrantReceipt> };
  notify: { partner(options: NotifyOptions): Promise<string | null>; clear(key: string): Promise<void> };
  activity: { post(post: ActivityPost): Promise<string | null> };
  /** Device-local storage. */
  local: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> };
}

export const platform: Platform = { db, session, now, rewards, notify, activity, local: { get: (key) => get(key), set } };

/** Rewards, notices and feed posts are extras: one that fails is logged and never disturbs the game. */
export async function extra(what: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    console.warn(`[word-kit] ${what} did not go through`, error);
  }
}
