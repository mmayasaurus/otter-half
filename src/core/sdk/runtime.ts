// First drop of the data layer: the complete public surface over an in-memory store, so that everything
// that imports '@/core/sdk' type-checks and runs. Replaced by the real engine (IndexedDB cache, outbox,
// WebSocket sync) behind the same exports.
import { createIdGenerator, compareIds } from './ids';
import { applyData, validateOp, type WireOp } from './protocol';
import type {
  BatchOp, BlobInfo, Channel, CodeTicket, ConnectionState, Doc, ExportBundle, Json, Member, MemberInit,
  Presence, Session, Space, SyncError, UploadOpts, WriteOpts,
} from './types';

export const now = (): number => Date.now();
export const newId = createIdGenerator(now);

type Listener = () => void;
const EMPTY: Doc[] = [];
const colls = new Map<string, { docs: Map<string, Doc>; list: Doc[] | null; subs: Set<Listener> }>();
function coll(name: string) {
  let c = colls.get(name);
  if (!c) colls.set(name, (c = { docs: new Map(), list: null, subs: new Set() }));
  return c;
}
function emit(name: string) {
  const c = coll(name);
  c.list = null;
  c.subs.forEach((fn) => fn());
}

let sessionState: Session = { status: 'signed-out', space: null, me: null, partner: null };
const sessionSubs = new Set<Listener>();
function setSession(next: Session) {
  sessionState = next;
  sessionSubs.forEach((fn) => fn());
}

function toWire(op: BatchOp): WireOp {
  switch (op.op) {
    case 'set': return { op: 'set', coll: op.coll, id: op.id, data: op.data, ...op.opts };
    case 'merge': return { op: 'merge', coll: op.coll, id: op.id, patch: op.patch, ...op.opts };
    case 'inc': return { op: 'inc', coll: op.coll, id: op.id, field: op.field, by: op.by };
    case 'del': return { op: 'del', coll: op.coll, id: op.id, ifRev: op.opts?.ifRev };
  }
}
function apply(op: BatchOp): Doc | undefined {
  const wire = toWire(op);
  validateOp(wire);
  const c = coll(op.coll);
  const cur = c.docs.get(op.id);
  const data = applyData(cur?.data as Json | undefined, wire);
  if (data === undefined) {
    c.docs.delete(op.id);
    emit(op.coll);
    return undefined;
  }
  const me = sessionState.me?.id ?? 'local';
  const t = now();
  const opts = 'opts' in op ? op.opts : undefined;
  const doc: Doc = {
    coll: op.coll, id: op.id, data, rev: (cur?.rev ?? 0) + 1,
    createdAt: cur?.createdAt ?? t, createdBy: cur?.createdBy ?? me, updatedAt: t, updatedBy: me,
    private: cur ? cur.private : Boolean(opts?.private || opts?.sealed), locked: false, pending: false,
  };
  c.docs.set(op.id, doc);
  emit(op.coll);
  return doc;
}

export const db = {
  get<T = any>(c: string, id: string): Doc<T> | undefined { return coll(c).docs.get(id) as Doc<T> | undefined; },
  list<T = any>(c: string): Doc<T>[] {
    const entry = coll(c);
    if (!entry.list) entry.list = entry.docs.size ? [...entry.docs.values()].sort((a, b) => compareIds(a.id, b.id)) : EMPTY;
    return entry.list as Doc<T>[];
  },
  async load(_c: string): Promise<void> {},
  isLoading(_c: string): boolean { return false; },
  async fetch<T = any>(c: string): Promise<Doc<T>[]> { return db.list<T>(c); },
  async set<T = any>(c: string, id: string, data: T, opts?: WriteOpts): Promise<Doc<T>> {
    return apply({ op: 'set', coll: c, id, data: data as Json, opts }) as Doc<T>;
  },
  async add<T = any>(c: string, data: T, opts?: WriteOpts): Promise<Doc<T>> { return db.set<T>(c, newId(), data, opts); },
  async merge<T = any>(c: string, id: string, patch: Partial<T> | Json, opts?: WriteOpts): Promise<Doc<T>> {
    return apply({ op: 'merge', coll: c, id, patch: patch as Json, opts }) as Doc<T>;
  },
  async inc(c: string, id: string, field: string, by: number): Promise<Doc> {
    return apply({ op: 'inc', coll: c, id, field, by }) as Doc;
  },
  async del(c: string, id: string, opts?: WriteOpts): Promise<void> { apply({ op: 'del', coll: c, id, opts }); },
  async reveal(c: string, id: string): Promise<Doc> {
    const cur = coll(c).docs.get(id);
    if (!cur) throw new Error('not found');
    const doc = { ...cur, private: false };
    coll(c).docs.set(id, doc);
    emit(c);
    return doc;
  },
  async update<T = any>(c: string, id: string, fn: (cur: T | undefined) => T | undefined, _opts?: WriteOpts): Promise<Doc<T> | undefined> {
    const next = fn(db.get<T>(c, id)?.data);
    if (next === undefined) { await db.del(c, id); return undefined; }
    return db.set<T>(c, id, next);
  },
  async batch(ops: BatchOp[]): Promise<void> { ops.forEach(apply); },
  subscribe(c: string, cb: () => void): () => void {
    const entry = coll(c);
    entry.subs.add(cb);
    return () => { entry.subs.delete(cb); };
  },
  async flush(): Promise<void> {},
};

const channelSubs = new Map<string, Set<(msg: any, from: string) => void>>();
export function channel<T = Json>(name: string): Channel<T> {
  return {
    send() {},
    on(cb) {
      let set = channelSubs.get(name);
      if (!set) channelSubs.set(name, (set = new Set()));
      set.add(cb);
      return () => { set.delete(cb); };
    },
  };
}

const OFFLINE: Presence = { online: false, at: null, lastSeen: null, state: {} };
export const presence = {
  get: (): Presence => OFFLINE,
  subscribe: (_cb: Listener): (() => void) => () => {},
};
export function setPresence(_state: Record<string, Json>): void {}
export function setPresenceRoute(_route: string | null): void {}

const CONN: ConnectionState = { online: false, syncing: false, pendingWrites: 0 };
export const connection = {
  get: (): ConnectionState => CONN,
  subscribe: (_cb: Listener): (() => void) => () => {},
};

export function onSyncError(_cb: (error: SyncError) => void): () => void { return () => {}; }

function ready(space: Space, me: Member): Space {
  setSession({ status: 'ready', space, me, partner: space.members.find((m) => m.id !== me.id) ?? null });
  return space;
}
export const session = {
  get: (): Session => sessionState,
  subscribe(cb: Listener): () => void { sessionSubs.add(cb); return () => { sessionSubs.delete(cb); }; },
  async createSpace(me: MemberInit, opts?: { name?: string }): Promise<Space> {
    const member: Member = { id: newId(), ...me, joinedAt: now() };
    return ready({ id: newId(), name: opts?.name ?? 'Our Raft', createdAt: now(), members: [member] }, member);
  },
  async joinSpace(_code: string, _me: MemberInit): Promise<Space> { throw new Error('not connected'); },
  async invite(): Promise<CodeTicket> { throw new Error('not connected'); },
  async updateMe(patch: Partial<MemberInit>): Promise<Member> {
    const { space, me } = sessionState;
    if (!space || !me) throw new Error('not signed in');
    const next = { ...me, ...patch };
    ready({ ...space, members: space.members.map((m) => (m.id === me.id ? next : m)) }, next);
    return next;
  },
  async updateSpace(patch: { name?: string }): Promise<Space> {
    const { space, me } = sessionState;
    if (!space || !me) throw new Error('not signed in');
    return ready({ ...space, ...patch }, me);
  },
  async linkDevice(): Promise<CodeTicket> { throw new Error('not connected'); },
  async claimDevice(_code: string): Promise<Space> { throw new Error('not connected'); },
  async signOut(): Promise<void> { setSession({ status: 'signed-out', space: null, me: null, partner: null }); },
  async exportAll(): Promise<ExportBundle> { throw new Error('not connected'); },
  async deleteSpace(): Promise<void> { setSession({ status: 'signed-out', space: null, me: null, partner: null }); },
};

export const blobs = {
  async upload(_file: Blob, _opts?: UploadOpts): Promise<BlobInfo> { throw new Error('not connected'); },
  url(id: string): string { return `/api/blobs/${id}`; },
  async remove(_id: string): Promise<void> {},
};
