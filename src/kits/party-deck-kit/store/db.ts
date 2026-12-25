// The slice of the platform database the stores need. Every write in the kit is one optimistic batch, so the
// whole kit works offline; tests hand in testing/fakeDb.ts instead.
import { db } from '@/core/sdk';
import type { BatchOp } from '@/core/sdk';

export interface DbDoc<T> { id: string; data: T; pending?: boolean }

export interface Db {
  get<T>(coll: string, id: string): DbDoc<T> | undefined;
  /** The same array until the collection changes: the stores memoise on its identity. */
  list<T>(coll: string): DbDoc<T>[];
  /** True until the local cache has been read; never waits for the network. */
  isLoading(coll: string): boolean;
  load(coll: string): Promise<void>;
  batch(ops: BatchOp[]): Promise<void>;
  subscribe(coll: string, cb: () => void): () => void;
}

export const platformDb: Db = db;

/** Derived data per list identity: recomputed only when the collection really changed. */
export function memoOnList<T, K extends string, V>(build: (docs: DbDoc<T>[], key: K) => V): (docs: DbDoc<T>[], key: K) => V {
  const cache = new WeakMap<DbDoc<T>[], Map<K, V>>();
  return (docs, key) => {
    let byKey = cache.get(docs);
    if (!byKey) cache.set(docs, (byKey = new Map()));
    let v = byKey.get(key);
    if (v === undefined) byKey.set(key, (v = build(docs, key)));
    return v;
  };
}

/** Wait until the local cache of every collection has been read. */
export function whenCached(db: Db, colls: readonly string[]): Promise<void> {
  if (colls.every((c) => !db.isLoading(c))) return Promise.resolve();
  return new Promise((resolve) => {
    const offs: (() => void)[] = [];
    const check = () => {
      if (colls.some((c) => db.isLoading(c))) return;
      offs.forEach((off) => off());
      resolve();
    };
    for (const c of colls) offs.push(db.subscribe(c, check));
    check();
  });
}
