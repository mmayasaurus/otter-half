// The shared heart of one Logbook: collections, the current picture of the world, change listeners.
import { ALL_COLLS } from './config';
import { NO_AMBIENT, type Ambient, type KitDb, type Ports } from './kitdb';
import type { Registry } from './registry';
import { buildWorld, type World } from './world';

/** How old the clock inside a cached picture may get before it is rebuilt (open halves depend on it). */
const FRESH_MS = 60_000;

export interface Core {
  db: KitDb;
  ports: Ports;
  registry: Registry;
  /** null while signed out. The same object until something changes. */
  world(): World | null;
  subscribe(cb: () => void): () => void;
  ambient(): Ambient;
  setAmbient(next: Ambient): void;
  /** Loads every collection for whoever is signed in. */
  load(): Promise<void>;
  loaded(): boolean;
  /** Runs an optimistic write without waiting; failures are reported. */
  fire(what: string, write: Promise<unknown>): void;
}

export function createCore(deps: { db: KitDb; ports: Ports; registry: Registry; definitions?: () => Promise<void> }): Core {
  const { ports, registry } = deps;
  const listeners = new Set<() => void>();
  let ambient: Ambient = NO_AMBIENT;
  let cached: World | null = null;
  let attached = false;
  let loading: { who: string; promise: Promise<void> } | null = null;
  let loadedFor: string | null = null;

  /** My own writes show in the very next read, whenever the SDK gets round to telling its listeners. */
  const wrote = <T>(result: T): T => {
    cached = null;
    return result;
  };
  const db: KitDb = {
    ...deps.db,
    merge: (...args) => wrote(deps.db.merge(...args)),
    mergeAll: (ops) => wrote(deps.db.mergeAll(ops)),
    inc: (...args) => wrote(deps.db.inc(...args)),
  };

  const changed = (): void => {
    cached = null;
    for (const cb of [...listeners]) cb();
  };
  function attach(): void {
    if (attached) return;
    attached = true;
    for (const coll of ALL_COLLS) db.subscribe(coll, changed);
    registry.subscribe(changed);
    ports.onWho(changed);
  }
  const identity = (): string | null => {
    const who = ports.who();
    return who ? `${who.spaceId}/${who.me}` : null;
  };

  return {
    db,
    ports,
    registry,
    world() {
      attach();
      const who = ports.who();
      if (!who) return null;
      if (!cached || ports.now() - cached.now > FRESH_MS) cached = buildWorld(db, ports, registry, ambient, who);
      return cached;
    },
    subscribe(cb) {
      attach();
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    ambient: () => ambient,
    setAmbient(next) {
      if (JSON.stringify(next) === JSON.stringify(ambient)) return;
      ambient = next;
      changed();
    },
    load() {
      attach();
      const who = identity();
      if (!who) return Promise.resolve();
      if (loading?.who !== who) {
        const promise = Promise.all([deps.definitions?.(), ...ALL_COLLS.map((coll) => db.load(coll))]).then(() => {
          loadedFor = who;
          changed();
        });
        loading = { who, promise };
        promise.catch((error: unknown) => {
          loading = null;
          ports.report('loading the Logbook', error);
        });
      }
      return loading.promise;
    },
    loaded: () => loadedFor !== null && loadedFor === identity(),
    fire(what, write) {
      write.catch((error: unknown) => ports.report(what, error));
    },
  };
}
