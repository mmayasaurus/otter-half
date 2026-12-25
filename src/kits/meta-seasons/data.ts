// The narrow slice of the document SDK this kit uses. Tests and the demo page put an in-memory twin behind it
// (./dev/memory.ts); the app uses the real thing.
import { db, newId, session, type Doc, type Member, type WriteOpts } from '@/core/sdk';

export type AlmanacDoc<T> = Pick<Doc<T>, 'id' | 'data' | 'rev' | 'createdAt' | 'createdBy' | 'locked'>;

export interface People {
  me: Member | null;
  partner: Member | null;
  members: readonly Member[];
  /** When the Raft was made. */
  createdAt: number | null;
}

export interface AlmanacData {
  get<T>(coll: string, id: string): AlmanacDoc<T> | undefined;
  list<T>(coll: string): readonly AlmanacDoc<T>[];
  load(coll: string): Promise<void>;
  /** With `ifRev` it resolves after the server answered: ConflictError or OfflineError otherwise. */
  set(coll: string, id: string, value: unknown, opts?: WriteOpts): Promise<unknown>;
  merge(coll: string, id: string, patch: unknown, opts?: WriteOpts): Promise<unknown>;
  del(coll: string, id: string): Promise<unknown>;
  subscribe(coll: string, cb: () => void): () => void;
  people(): People;
  subscribePeople(cb: () => void): () => void;
  newId(): string;
}

export const sdkData: AlmanacData = {
  get: (coll, id) => db.get(coll, id),
  list: (coll) => db.list(coll),
  load: (coll) => db.load(coll),
  set: (coll, id, value, opts) => db.set(coll, id, value, opts),
  merge: (coll, id, patch, opts) => db.merge(coll, id, patch, opts),
  del: (coll, id) => db.del(coll, id),
  subscribe: (coll, cb) => db.subscribe(coll, cb),
  people() {
    const { me, partner, space } = session.get();
    return { me, partner, members: space?.members ?? [], createdAt: space?.createdAt ?? null };
  },
  subscribePeople: (cb) => session.subscribe(cb),
  newId,
};
