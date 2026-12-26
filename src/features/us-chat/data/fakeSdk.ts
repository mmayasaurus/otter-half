// Test only: a small in-memory stand-in for the parts of the platform the data layer talks to.
import { vi } from 'vitest';
import type { Member } from '@/core/sdk';
import type { WaveResult } from '@/kits/us-common-kit';

interface FakeDoc { id: string; data: Record<string, unknown>; createdBy: string; pending: boolean }
type Data = Record<string, unknown>;

export const T0 = Date.UTC(2026, 11, 15, 12);
const member = (id: string, name: string): Member => ({ id, name } as unknown as Member);
export const ANN = member('ann', 'Ann');
export const BEN = member('ben', 'Ben');

const colls = new Map<string, Map<string, FakeDoc>>();
const subs = new Map<string, Set<() => void>>();
let clock = T0;
let serial = 0;
let who: { me: Member; partner: Member | null } = { me: ANN, partner: BEN };
/** collections that exist on the server but were not fetched yet */
const remote = new Set<string>();
export const world = {
  createdAt: Date.UTC(2026, 6, 3), online: true, wave: 'sent' as WaveResult, uploadError: null as Error | null,
  reset(): void {
    colls.clear();
    subs.clear();
    remote.clear();
    clock = T0;
    serial = 0;
    who = { me: ANN, partner: BEN };
    Object.assign(world, { createdAt: Date.UTC(2026, 6, 3), online: true, wave: 'sent', uploadError: null });
  },
  as(me: Member, partner: Member | null = me === ANN ? BEN : ANN): void {
    who = { me, partner };
  },
  pass(ms: number): void {
    clock += ms;
  },
  at: (t: number): void => {
    clock = t;
  },
  hold: (coll: string): void => {
    remote.add(coll);
  },
  put(coll: string, id: string, data: Data, by: string): void {
    table(coll).set(id, { id, data, createdBy: by, pending: false });
    tell(coll);
  },
  data: (coll: string, id: string): Data | undefined => colls.get(coll)?.get(id)?.data,
  all: (coll: string): FakeDoc[] => [...(colls.get(coll)?.values() ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1)),
};

function table(coll: string): Map<string, FakeDoc> {
  let t = colls.get(coll);
  if (!t) colls.set(coll, (t = new Map()));
  return t;
}
const tell = (coll: string): void => subs.get(coll)?.forEach((fn) => fn());
function merged(base: Data, patch: Data): Data {
  const out: Data = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else if (typeof v === 'object' && !Array.isArray(v)) out[k] = merged((out[k] as Data | undefined) ?? {}, v as Data);
    else out[k] = v;
  }
  return out;
}
const apply = (coll: string, id: string, make: (old: Data) => Data): void => {
  const old = table(coll).get(id);
  table(coll).set(id, { id, data: make(old?.data ?? {}), createdBy: old?.createdBy ?? who.me.id, pending: true });
  tell(coll);
};

const db = {
  get: (coll: string, id: string) => (remote.has(coll) ? undefined : colls.get(coll)?.get(id)),
  list: (coll: string) => (remote.has(coll) ? [] : world.all(coll)),
  isLoading: () => false,
  load: async (coll: string) => {
    if (world.online && remote.delete(coll)) tell(coll);
  },
  set: async (coll: string, id: string, data: Data) => apply(coll, id, () => merged({}, data)),
  merge: async (coll: string, id: string, patch: Data) => apply(coll, id, (old) => merged(old, patch)),
  inc: async (coll: string, id: string, field: string, by: number) => apply(coll, id, (old) => ({ ...old, [field]: ((old[field] as number | undefined) ?? 0) + by })),
  del: async (coll: string, id: string) => {
    table(coll).delete(id);
    tell(coll);
  },
  batch: async (ops: Array<{ op: 'set' | 'merge' | 'inc' | 'del'; coll: string; id: string; data?: Data; patch?: Data; field?: string; by?: number }>) => {
    for (const o of ops) {
      if (o.op === 'set') await db.set(o.coll, o.id, o.data!);
      else if (o.op === 'merge') await db.merge(o.coll, o.id, o.patch!);
      else if (o.op === 'inc') await db.inc(o.coll, o.id, o.field!, o.by!);
      else await db.del(o.coll, o.id);
    }
  },
  subscribe: (coll: string, fn: () => void) => {
    if (!subs.has(coll)) subs.set(coll, new Set());
    subs.get(coll)!.add(fn);
    return () => subs.get(coll)?.delete(fn);
  },
};

export class OfflineError extends Error {}
export const sdk = {
  db, OfflineError, now: () => clock, newId: () => `${String(clock).padStart(15, '0')}${String(++serial).padStart(6, '0')}`,
  session: { get: () => ({ ...who, space: { id: 'raft', createdAt: world.createdAt } }) },
  blobs: {
    url: (id: string) => `/blob/${id}`,
    upload: vi.fn(async () => {
      if (world.uploadError) throw world.uploadError;
      return { id: `blob${++serial}` };
    }),
    remove: vi.fn(async () => undefined),
  },
};
/** Items live in core.inbox like the real ones: one per person and key, unread again each time it is sent. */
const INBOX = 'core.inbox';
export const notify = {
  partner: vi.fn(async (o: { key: string; title: string; body?: string }) => {
    const to = who.partner?.id;
    if (to) await db.set(INBOX, `${to}.${o.key}`, { to, key: o.key, title: o.title, ...(o.body ? { body: o.body } : {}) });
  }),
  clear: vi.fn(async (key: string) => {
    for (const d of world.all(INBOX)) if (d.data.key === key) await db.del(INBOX, d.id);
  }),
};
/** What is in someone's inbox, and putting it down as read. */
export const inbox = {
  of: (id: string): Data[] => world.all(INBOX).filter((d) => d.data.to === id).map((d) => d.data),
  read(id: string): void {
    for (const d of world.all(INBOX)) if (d.data.to === id) world.put(INBOX, d.id, { ...d.data, readAt: clock }, d.createdBy);
  },
};
export const services = { notify, day: { today: () => '2026-12-15', key: (t: number) => new Date(t).toISOString().slice(0, 10) } };
export const kit = {
  STICKERS: [{ id: 'cuddle', label: 'Cuddle' }], moment: vi.fn(async () => undefined), unkeep: vi.fn(async () => undefined), sendWave: vi.fn(async () => world.wave),
};
export const flushWork = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
