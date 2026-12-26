// "Is this phone's copy of a collection current?" (spec 4.1, "Synced"). No SDK import: platform.ts wires it.
//
// A copy is current once db.refresh() has answered true on the connection that is open now. It then stays current for as
// long as that connection lasts, because the server sends every change and every acknowledgement in order on one socket:
// when my part turns confirmed, an unsend that beat it has already been applied here, so no second reload is needed.
// Losing the connection makes every copy doubtful again. One question per collection, however many hooks ask.

export const RETRY_MS = 5_000;

export interface SyncDeps {
  online(): boolean;
  onConnection(cb: () => void): () => void;
  /** db.refresh(): true when the cache holds everything the server had when it answered */
  refresh(collection: string): Promise<boolean>;
}
export interface SyncStore {
  isCurrent(collection: string): boolean;
  /** Starts asking about a collection and calls back whenever the answer changes. */
  watch(collection: string, cb: () => void): () => void;
}

interface Entry {
  current: boolean;
  /** the connection a question is out on, if one is */
  asking?: number;
  retry?: ReturnType<typeof setTimeout>;
  watchers: Set<() => void>;
}

export function createSyncStore(deps: SyncDeps): SyncStore {
  const entries = new Map<string, Entry>();
  let connection = 0; // counts connections, so an answer from an earlier one is recognised and dropped
  let online = false;
  let listening = false;

  const tell = (e: Entry): void => {
    for (const cb of [...e.watchers]) cb();
  };
  const ask = (collection: string, e: Entry): void => {
    if (!online || e.current || e.asking === connection || e.retry !== undefined || e.watchers.size === 0) return;
    const asked = connection;
    e.asking = asked;
    deps.refresh(collection).catch(() => false).then((ok) => {
      if (asked !== connection || !online) return;
      e.asking = undefined;
      if (ok) {
        e.current = true;
        tell(e);
        return;
      }
      e.retry = setTimeout(() => {
        e.retry = undefined;
        ask(collection, e);
      }, RETRY_MS);
    });
  };
  const onConnection = (): void => {
    const next = deps.online();
    if (next === online) return;
    online = next;
    if (online) {
      for (const [collection, e] of entries) ask(collection, e);
      return;
    }
    connection += 1;
    for (const e of entries.values()) {
      e.asking = undefined;
      if (e.retry !== undefined) clearTimeout(e.retry);
      e.retry = undefined;
      if (!e.current) continue;
      e.current = false;
      tell(e);
    }
  };

  return {
    isCurrent: (collection) => online && entries.get(collection)?.current === true,
    watch(collection, cb) {
      if (!listening) {
        listening = true;
        deps.onConnection(onConnection);
        online = deps.online();
      }
      let e = entries.get(collection);
      if (!e) entries.set(collection, (e = { current: false, watchers: new Set() }));
      const entry = e;
      entry.watchers.add(cb);
      ask(collection, entry);
      return () => { entry.watchers.delete(cb); };
    },
  };
}
