// Everything the kit's core functions need from the outside, as one object. Public functions bind realIO();
// tests bind one of the two clients of testing/fake-io.ts. Whether the phone is online is not part of it:
// the calls that need the server reject with OfflineError, and hooks read useConnection().
import { db, newId, now, session } from '@/core/sdk';
import type { BatchOp, Doc, Member, WriteOpts } from '@/core/sdk';
import { deviceLedger, type Ledger } from './ledger';
import { realPlatform, type DuoPlatform } from './platform';
import { DuoError } from './types';

/** The part of the SDK's `db` the kit uses. */
export interface DuoDb {
  get<T>(coll: string, id: string): Doc<T> | undefined;
  list<T>(coll: string): Doc<T>[];
  isLoading(coll: string): boolean;
  load(coll: string): Promise<void>;
  set<T>(coll: string, id: string, data: T, opts?: WriteOpts): Promise<Doc<T>>;
  merge<T>(coll: string, id: string, patch: unknown, opts?: WriteOpts): Promise<Doc<T>>;
  del(coll: string, id: string, opts?: WriteOpts): Promise<void>;
  reveal<T>(coll: string, id: string): Promise<Doc<T>>;
  update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<Doc<T> | undefined>;
  batch(ops: BatchOp[]): Promise<void>;
  subscribe(coll: string, cb: () => void): () => void;
}

export interface DuoIO {
  db: DuoDb;
  now(): number;
  newId(): string;
  /** Throws DuoError('not-ready') while nobody is signed in. */
  readonly me: Member;
  readonly partner: Member | null;
  readonly spaceId: string;
  ledger: Ledger;
  platform: DuoPlatform;
}

const REAL: DuoIO = {
  db,
  now,
  newId,
  get me() {
    const { me } = session.get();
    if (!me) throw new DuoError('not-ready', 'word-duo-kit needs a signed-in session');
    return me;
  },
  get partner() {
    return session.get().partner;
  },
  get spaceId() {
    const { space } = session.get();
    if (!space) throw new DuoError('not-ready', 'word-duo-kit needs a signed-in session');
    return space.id;
  },
  ledger: deviceLedger,
  platform: realPlatform,
};

export function realIO(): DuoIO {
  return REAL;
}

/**
 * Make sure this phone's copy of a collection has been read. Waits for the server only on the very first read,
 * so finishing a game never hangs on a slow connection.
 */
export async function cached(io: DuoIO, coll: string): Promise<void> {
  if (io.db.isLoading(coll)) await io.db.load(coll);
}
