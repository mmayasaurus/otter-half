// A small in-memory '@/core/sdk' and '@/core/services' for this kit's tests. One shared "server", two people who
// can each be the one holding the phone; private documents are only visible to their author. Use:
//   vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
//   vi.mock('@/core/services', async () => (await import('./testing/fake')).services);
import { useCallback, useSyncExternalStore } from 'react';
import { vi } from 'vitest';
import { createDay } from '@/core/services/day';
import type { BatchOp, Connection, FakeDoc, Json, Person, Session } from './fakeTypes';

export const A: Person = { id: 'memberA', name: 'Robin', color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 };
export const B: Person = { id: 'memberB', name: 'Sam', color: '#e76f51', otter: { fur: '#6b4a34', belly: '#f0dcc0' }, joinedAt: 2 };

/** 2026-12-25, noon UTC. */
export const NOON = Date.UTC(2026, 11, 25, 12);

const docs = new Map<string, FakeDoc>();
const lists = new Map<string, FakeDoc[]>();
const listeners = new Set<() => void>();
const errorListeners = new Set<(e: { code: string; message: string; ops: BatchOp[] }) => void>();
let clock = NOON;
let ids = 0;
let me: Person | null = A;
let paired = true;
let connection: Connection = { online: true, syncing: false, pendingWrites: 0 };
let presence: { online: boolean; at: string | null; lastSeen: number | null; state: Record<string, Json> } = { online: true, at: null, lastSeen: null, state: {} };
let session: Session;
let holding = false;

function buildSession(): Session {
  const partner = !paired ? null : me === A ? B : A;
  const members = paired ? [A, B] : [A];
  return me ? { status: 'ready', me, partner, space: { id: 's1', name: '', createdAt: 1, members } } : { status: 'signed-out', me: null, partner: null, space: null };
}
session = buildSession();

const changed = (): void => {
  lists.clear();
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const obj = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
function merge(target: Json | undefined, patch: Json): Json {
  if (!obj(patch)) return patch;
  const out: Record<string, Json> = obj(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = merge(out[k], v);
  }
  return out;
}

const NAME = /^[A-Za-z0-9._-]{1,80}$/;
const path = (coll: string, id: string): string => `${coll}/${id}`;
const visible = (d: FakeDoc | undefined): d is FakeDoc => d != null && (!d.private || d.createdBy === me?.id);

function apply(op: BatchOp): void {
  if (!NAME.test(op.coll) || !NAME.test(op.id)) throw new Error(`bad name ${op.coll}/${op.id}`);
  const at = path(op.coll, op.id);
  const old = docs.get(at);
  if (op.op === 'del') {
    docs.delete(at);
    return;
  }
  const field = op.op === 'inc' ? op.field : '';
  const before = obj(old?.data) ? old.data[field] : undefined;
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? merge(old?.data, op.patch) : merge(old?.data ?? {}, { [field]: (typeof before === 'number' ? before : 0) + (op as { by: number }).by });
  const by = me?.id ?? 'nobody';
  docs.set(at, {
    coll: op.coll, id: op.id, data: JSON.parse(JSON.stringify(data)) as Json, rev: (old?.rev ?? 0) + 1, locked: false, pending: holding,
    createdAt: old?.createdAt ?? clock, createdBy: old?.createdBy ?? by, updatedAt: clock, updatedBy: by,
    private: old?.private ?? Boolean('opts' in op && op.opts?.private),
  });
}

const named = (name: string): Error => Object.assign(new Error(name), { name });
const db = {
  get(coll: string, id: string) {
    const d = docs.get(path(coll, id));
    return visible(d) ? d : undefined;
  },
  list(coll: string): FakeDoc[] {
    let list = lists.get(coll);
    if (!list) lists.set(coll, (list = [...docs.values()].filter((d) => d.coll === coll && visible(d)).sort((x, y) => (x.id < y.id ? -1 : 1))));
    return list;
  },
  load: async (): Promise<void> => undefined,
  isLoading: (): boolean => false,
  async set(coll: string, id: string, data: Json, opts?: { private?: boolean }) {
    apply({ op: 'set', coll, id, data, opts });
    changed();
    return db.get(coll, id);
  },
  async merge(coll: string, id: string, patch: Json) {
    apply({ op: 'merge', coll, id, patch });
    changed();
    return db.get(coll, id);
  },
  async inc(coll: string, id: string, field: string, by: number) {
    apply({ op: 'inc', coll, id, field, by });
    changed();
    return db.get(coll, id);
  },
  async del(coll: string, id: string, opts?: { ifRev?: number }) {
    if (opts?.ifRev !== undefined) {
      if (!connection.online) throw named('OfflineError');
      if (docs.get(path(coll, id))?.rev !== opts.ifRev) throw named('ConflictError');
    }
    apply({ op: 'del', coll, id });
    changed();
  },
  /** Delivers what hold() has kept back. */
  async flush() {
    if (holding) fake.hold(false);
  },
  async batch(ops: BatchOp[]) {
    ops.forEach(apply);
    changed();
  },
  subscribe: (_coll: string, fn: () => void) => subscribe(fn),
};

const useStore = <T,>(read: () => T): T => useSyncExternalStore(subscribe, read, read);

export const setPresence = vi.fn();
export const sdk = {
  db,
  now: () => clock,
  newId: () => `id${String(++ids).padStart(6, '0')}`,
  session: { get: () => session, subscribe },
  connection: { get: () => connection, subscribe },
  setPresence,
  onSyncError(fn: (e: { code: string; message: string; ops: BatchOp[] }) => void) {
    errorListeners.add(fn);
    return () => void errorListeners.delete(fn);
  },
  useCollection: (coll: string) => ({ docs: useStore(() => db.list(coll)), loading: false }),
  useDoc(coll: string, id: string | null) {
    const doc = useStore(() => (id ? db.get(coll, id) : undefined));
    return { doc, data: doc?.data, loading: false };
  },
  useSession: () => useStore(() => session),
  useMe() {
    useStore(() => clock); // passing time re-renders, as the kit's own timers would
    const person = useStore(() => session.me);
    if (!person) throw new Error('not signed in');
    return person;
  },
  usePartner: () => useStore(() => session.partner),
  useConnection: () => useStore(() => connection),
  usePresence: () => useStore(() => presence),
};

const day = createDay({ now: () => clock, zone: 'UTC' });
interface Notice { to: string; key: string | null; title: string }
const INBOX = 'core.inbox';
const noticeId = (to: string, key: string): string => `${to}.${key.replace(/[^A-Za-z0-9._-]/g, '-')}`.slice(0, 80);
/** One inbox line per recipient and key; clear() removes both people's unless told whose, as the real service does. */
const notices = {
  partner: vi.fn(async ({ key = null, title }: { key?: string | null; title: string }) => {
    const to = session.partner?.id;
    if (!to) return null;
    const id = noticeId(to, key ?? `n${++ids}`);
    await db.set(INBOX, id, { to, key, title });
    return id;
  }),
  clear: vi.fn(async (key: string, { who = 'both' }: { who?: 'both' | 'me' | 'partner' } = {}) => {
    for (const person of [A, B]) if (who === 'both' || (who === 'me') === (person.id === me?.id)) await db.del(INBOX, noticeId(person.id, key));
  }),
  dismiss: vi.fn(async (id: string) => db.del(INBOX, id)),
};
const mineId = (key: string): string => `${me?.id}.${key}`;
const getMine = (key: string, fallback: Json): Json => {
  const data = db.get('core.mysettings', mineId(key))?.data;
  return obj(data) && 'value' in data ? data.value : fallback;
};
const setMine = async (key: string, value: Json): Promise<void> => void (await db.set('core.mysettings', mineId(key), { value }, { private: true }));
export const services = {
  day,
  useToday: () => useStore(() => day.today()),
  notify: notices,
  useInbox() {
    const all = useStore(() => db.list(INBOX));
    return { items: all.map((d) => ({ id: d.id, ...(d.data as unknown as Notice) })).filter((item) => item.to === me?.id) };
  },
  rewards: { grant: vi.fn(async () => undefined) },
  activity: { post: vi.fn(async () => undefined) },
  settings: { getMine, setMine },
  useMySetting(key: string, fallback: Json) {
    useStore(() => db.get('core.mysettings', mineId(key)));
    const set = useCallback((value: Json) => setMine(key, value), [key]);
    return [getMine(key, fallback), set] as const;
  },
};

const DEFAULT_QUIET_HOURS = { on: true, start: '21:30', end: '08:00' };
let quietHours = DEFAULT_QUIET_HOURS;
export const notifyKit = {
  useNotifyPrefs: () => [{ quietHours: useStore(() => quietHours) }, () => undefined] as const,
};

export const fake = {
  reset(): void {
    docs.clear();
    lists.clear();
    clock = NOON;
    ids = 0;
    holding = false;
    paired = true;
    me = A;
    connection = { online: true, syncing: false, pendingWrites: 0 };
    presence = { online: true, at: null, lastSeen: null, state: {} };
    quietHours = DEFAULT_QUIET_HOURS;
    session = buildSession();
    for (const spy of [notices.partner, notices.clear, notices.dismiss, services.rewards.grant, services.activity.post, setPresence]) spy.mockClear();
    changed();
  },
  /** Hand the phone to the other person. */
  signIn(who: 'A' | 'B'): void {
    me = who === 'A' ? A : B;
    session = buildSession();
    changed();
  },
  /** Only A has joined. */
  solo(): void {
    paired = false;
    me = A;
    session = buildSession();
    changed();
  },
  pass(ms: number): void {
    clock += ms;
    changed();
  },
  setClock(at: number): void {
    clock = at;
    changed();
  },
  presence(state: Record<string, Json>, online = true): void {
    presence = { ...presence, online, state };
    changed();
  },
  connection(next: Partial<Connection>): void {
    connection = { ...connection, ...next };
    changed();
  },
  quietHours(next: typeof DEFAULT_QUIET_HOURS): void {
    quietHours = next;
    changed();
  },
  /** While on, everything written shows as pending; switching it off delivers it all. */
  hold(on: boolean): void {
    holding = on;
    if (!on) for (const [at, d] of docs) if (d.pending) docs.set(at, { ...d, pending: false });
    changed();
  },
  refuse(op: BatchOp): void {
    docs.delete(path(op.coll, op.id));
    changed();
    errorListeners.forEach((fn) => fn({ code: 'refused', message: 'no', ops: [op] }));
  },
  /** Titles in someone's inbox. */
  inbox: (who: 'A' | 'B'): string[] =>
    [...docs.values()].filter((d) => d.coll === INBOX).map((d) => d.data as unknown as Notice).filter((n) => n.to === (who === 'A' ? A : B).id).map((n) => n.title),
  data: (coll: string, id: string): Json | undefined => docs.get(path(coll, id))?.data,
  ids: (coll: string): string[] => [...docs.values()].filter((d) => d.coll === coll).map((d) => d.id).sort(),
  collections: (): string[] => [...new Set([...docs.values()].map((d) => d.coll))].filter((coll) => coll !== INBOX).sort(),
};
