// A small in-memory '@/core/sdk' for data.test.ts: two members, one server, compare-and-set, an offline switch.
type Data = Record<string, any>;
interface Stored { coll: string; id: string; data: Data; rev: number; private: boolean; updatedBy: string }

export class OfflineError extends Error {}
export class ApiError extends Error {}

const docs = new Map<string, Stored>();
export const world = { now: 0, online: true, refuses: false, me: 'a', solo: false };
/** Runs once inside the next compare-and-set, after the read: the other phone gets there first. */
let race: (() => void) | null = null;

const key = (coll: string, id: string): string => `${coll}/${id}`;
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
function put(coll: string, id: string, data: Data, priv = false): void {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(id)) throw new Error(`bad id ${id}`);
  const cur = docs.get(key(coll, id));
  docs.set(key(coll, id), { coll, id, data: copy(data), rev: (cur?.rev ?? 0) + 1, private: cur?.private ?? priv, updatedBy: world.me });
}
function merge(cur: Data | undefined, patch: Data): Data {
  const out: Data = { ...cur };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = typeof v === 'object' && !Array.isArray(v) ? merge(out[k], v) : v;
  }
  return out;
}

export const db = {
  get: (coll: string, id: string) => docs.get(key(coll, id)),
  list: (coll: string) => [...docs.values()].filter((d) => d.coll === coll).sort((a, b) => (a.id < b.id ? -1 : 1)),
  load: async () => undefined,
  async set(coll: string, id: string, data: Data, opts?: { private?: boolean }) { put(coll, id, data, opts?.private); },
  async merge(coll: string, id: string, patch: Data, opts?: { private?: boolean }) {
    put(coll, id, merge(docs.get(key(coll, id))?.data, patch), opts?.private);
  },
  async inc(coll: string, id: string, field: string, by: number) {
    const cur = docs.get(key(coll, id))?.data ?? {};
    put(coll, id, { ...cur, [field]: (cur[field] ?? 0) + by });
  },
  async batch(ops: any[]) {
    for (const o of ops) {
      if (o.op === 'del') docs.delete(key(o.coll, o.id));
      else if (o.op === 'set') await db.set(o.coll, o.id, o.data, o.opts);
      else if (o.op === 'merge') await db.merge(o.coll, o.id, o.patch, o.opts);
      else await db.inc(o.coll, o.id, o.field, o.by);
    }
  },
  async update(coll: string, id: string, fn: (cur: Data | undefined) => Data, opts?: { private?: boolean }) {
    for (;;) {
      const before = docs.get(key(coll, id));
      const next = fn(before && copy(before.data));
      if (!world.online) throw new OfflineError();
      if (world.refuses) throw new ApiError();
      race?.();
      race = null;
      if (docs.get(key(coll, id))?.rev !== before?.rev) continue;
      put(coll, id, next, opts?.private);
      return docs.get(key(coll, id));
    }
  },
};

export const now = (): number => world.now;
const member = (id: string) => ({ id, name: id === 'a' ? 'Robin' : 'Sam' });
export const session = {
  get: () => ({ me: member(world.me), partner: world.solo ? null : member(world.me === 'a' ? 'b' : 'a'), space: { id: 'raft' } }),
};

export function reset(at: number): void {
  docs.clear();
  race = null;
  Object.assign(world, { now: at, online: true, refuses: false, me: 'a', solo: false });
}
export const beforeNextCas = (fn: () => void): void => void (race = fn);
