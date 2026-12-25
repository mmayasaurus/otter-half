// Names of the kit's collections and the small I/O helpers every store file shares.
import { ConflictError, OfflineError, db, session } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';
import type { CounterInc } from '../logic/rope';

export const C = {
  bests: 'arcade-kit.bests',
  coopRecords: 'arcade-kit.coopRecords',
  challenges: 'arcade-kit.challenges',
  entries: 'arcade-kit.entries',
  sealed: 'arcade-kit.sealed',
  weeks: 'arcade-kit.weeks',
  rivalry: 'arcade-kit.rivalry',
  outcomes: 'arcade-kit.outcomes',
  comfort: 'arcade-kit.comfort',
  ghosts: 'arcade-kit.ghosts',
  links: 'arcade-kit.links',
  drafts: 'arcade-kit.drafts',
} as const;

export interface Who { me: Member; partner: Member | null; spaceId: string; }

/** Who is signed in, for code outside React; null while signed out. */
export function whoOrNull(): Who | null {
  const s = session.get();
  return s.me ? { me: s.me, partner: s.partner, spaceId: s.space?.id ?? '' } : null;
}

export function who(): Who {
  const w = whoOrNull();
  if (!w) throw new Error('arcade-kit needs a signed-in session');
  return w;
}

const ID = /^[A-Za-z0-9._-]{1,80}$/;
/** Development guard for the document-id budget (spec section 5). */
export function id(...parts: string[]): string {
  const made = parts.join('.');
  if (import.meta.env?.DEV && !ID.test(made)) throw new Error(`arcade-kit: bad document id "${made}"`);
  return made;
}

/** Documents are plain JSON; optional keys that are undefined are dropped rather than sent. */
export function json(value: object): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

const LOCAL_LIMIT_MS = 3000;
const SERVER_LIMIT_MS = 4000;

/** Resolves as soon as the local cache of each collection can be read; never waits for the network. */
export async function loadLocal(...colls: string[]): Promise<void> {
  await Promise.all(colls.map((coll) => {
    const loaded = db.load(coll).catch(() => undefined);
    if (!db.isLoading(coll)) return undefined;
    return new Promise<void>((resolve) => {
      let off = (): void => {};
      const finish = (): void => {
        clearTimeout(timer);
        off();
        resolve();
      };
      const timer = setTimeout(finish, LOCAL_LIMIT_MS);
      off = db.subscribe(coll, () => {
        if (!db.isLoading(coll)) finish();
      });
      void loaded.then(finish);
    });
  }));
}

/** Up to date with the server when it answers in time; otherwise carries on with the cache. */
export async function loadFresh(...colls: string[]): Promise<void> {
  await Promise.all(colls.map((coll) => new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, SERVER_LIMIT_MS);
    db.load(coll).catch(() => undefined).finally(() => {
      clearTimeout(timer);
      resolve();
    });
  })));
}

export function readDoc<T>(coll: string, docId: string): Doc<T> | undefined {
  return db.get<T>(coll, docId);
}

/** The data of a readable document; undefined when missing or sealed. */
export function readData<T>(coll: string, docId: string): T | undefined {
  const doc = db.get<T>(coll, docId);
  return doc && !doc.locked ? doc.data : undefined;
}

export function incOps(incs: readonly CounterInc[]): BatchOp[] {
  return incs.map((i) => ({ op: 'inc', coll: C[i.table], id: id(i.id), field: i.field, by: 1 }));
}

/** 'ok' when the guarded batch landed, 'taken' when someone else was first, 'offline' when nobody answered. */
export async function guarded(run: () => Promise<unknown>): Promise<'ok' | 'taken' | 'offline'> {
  try {
    await run();
    return 'ok';
  } catch (error) {
    if (error instanceof ConflictError) return 'taken';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
}

/** Work nobody waits for. Being offline is normal; anything else is worth a line in the console. */
export function background(what: string, run: () => Promise<unknown>): void {
  void (async () => {
    try {
      await run();
    } catch (error) {
      if (!(error instanceof OfflineError)) console.warn(`[arcade-kit] ${what}`, error);
    }
  })();
}

class Unchanged extends Error {}

/**
 * Compare-and-set edit that writes nothing when `edit` returns undefined.
 * Resolves true when the document was written.
 */
export async function updateIf<T extends object>(
  coll: string, docId: string, edit: (current: T | undefined) => T | undefined,
): Promise<boolean> {
  try {
    await db.update<Json>(coll, docId, (current) => {
      const next = edit(current as unknown as T | undefined);
      if (next === undefined) throw new Unchanged();
      return json(next);
    });
    return true;
  } catch (error) {
    if (error instanceof Unchanged) return false;
    throw error;
  }
}
