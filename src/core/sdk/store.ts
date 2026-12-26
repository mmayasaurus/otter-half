// Local persistence for the sync engine: a tiny ordered key-value interface with an IndexedDB
// implementation (idb-keyval) and an in-memory one (tests, and browsers where IndexedDB is unavailable).
//
// Key layout (one database per Raft and member):
//   d|<coll>|<id>   the last server version of a document, as this member sees it
//   c|<coll>        { seq } — the collection is complete up to this seq
//   o|<write id>    a queued write that the server has not confirmed yet (write ids sort by time)

import { createStore, promisifyRequest, type UseStore } from 'idb-keyval';

export interface KV {
  get(key: string): Promise<unknown>;
  /** every entry whose key starts with `prefix`, in key order */
  range(prefix: string): Promise<Array<[string, unknown]>>;
  /** sets and deletes applied together */
  write(sets: Array<[string, unknown]>, dels: string[]): Promise<void>;
  /** removes everything */
  clear(): Promise<void>;
}

export function memoryKV(): KV {
  const map = new Map<string, unknown>();
  return {
    async get(key) {
      const value = map.get(key);
      return value === undefined ? undefined : structuredClone(value);
    },
    async range(prefix) {
      const out: Array<[string, unknown]> = [];
      for (const [key, value] of map) if (key.startsWith(prefix)) out.push([key, structuredClone(value)]);
      return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    },
    async write(sets, dels) {
      for (const [key, value] of sets) map.set(key, structuredClone(value));
      for (const key of dels) map.delete(key);
    },
    async clear() {
      map.clear();
    },
  };
}

function idbKV(name: string): KV {
  const store: UseStore = createStore(name, 'kv');
  return {
    get(key) {
      return store('readonly', (s) => promisifyRequest<unknown>(s.get(key)));
    },
    range(prefix) {
      return store('readonly', async (s) => {
        const bounds = IDBKeyRange.bound(prefix, prefix + '\uffff');
        const keysRequest = s.getAllKeys(bounds);
        const valuesRequest = s.getAll(bounds);
        const [keys, values] = await Promise.all([promisifyRequest(keysRequest), promisifyRequest(valuesRequest)]);
        return keys.map((key, i) => [String(key), values[i] as unknown] as [string, unknown]);
      });
    },
    write(sets, dels) {
      if (!sets.length && !dels.length) return Promise.resolve();
      return store('readwrite', (s) => {
        for (const [key, value] of sets) s.put(value, key);
        for (const key of dels) s.delete(key);
        return promisifyRequest(s.transaction);
      });
    },
    clear() {
      return store('readwrite', (s) => {
        s.clear();
        return promisifyRequest(s.transaction);
      });
    },
  };
}

/**
 * Opens the durable store called `name`, or an in-memory one when IndexedDB cannot be used (private
 * browsing modes that forbid it, tests). Every operation of the durable store falls back to memory if the
 * database stops working mid-session, so the app keeps running — it just loses offline durability.
 */
const HANG_TICK = 500;
const HANG_TICKS = 20;

/**
 * Some browsers occasionally never answer an IndexedDB request: treat that as a failure, not a wait.
 * The ten seconds are counted in ticks of a running page. A page that was frozen (the phone slept, or was very busy)
 * wakes up with the answer and an overdue timer at once; one long pause must not count as "never answered".
 */
export function orHang<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let left = HANG_TICKS;
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) return;
      clearInterval(timer);
      reject(new Error('IndexedDB did not answer'));
    }, HANG_TICK);
    work.then(resolve, reject).finally(() => clearInterval(timer));
  });
}

export function openKV(name: string): KV {
  if (typeof indexedDB === 'undefined') return memoryKV();
  let durable: KV | null;
  try {
    durable = idbKV(name);
  } catch {
    durable = null;
  }
  const fallback = memoryKV();
  let broken = durable === null;
  async function guard<T>(run: (kv: KV) => Promise<T>): Promise<T> {
    if (!broken && durable) {
      try {
        return await orHang(run(durable));
      } catch (err) {
        broken = true;
        console.warn('[sdk] local storage is unavailable; continuing without the offline cache', err);
      }
    }
    return run(fallback);
  }
  return {
    get: (key) => guard((kv) => kv.get(key)),
    range: (prefix) => guard((kv) => kv.range(prefix)),
    write: (sets, dels) => guard((kv) => kv.write(sets, dels)),
    clear: () => guard((kv) => kv.clear()),
  };
}
