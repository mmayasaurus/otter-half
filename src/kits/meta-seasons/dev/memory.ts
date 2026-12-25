// An in-memory twin of the document SDK for unit tests and the demo page: one "server" and any number of phones,
// with compare-and-set, sealed and private documents, and phones that can go offline. Not used by the app.
import { ConflictError, type Member, OfflineError, type WriteOpts } from '@/core/sdk';
import type { AlmanacData, AlmanacDoc, People } from '../data';

interface Row {
  id: string; data: unknown; rev: number; createdAt: number; createdBy: string; isPrivate: boolean; seal?: string;
}

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** JSON merge patch, as the SDK does it: null removes a key. */
function patch(cur: unknown, p: unknown): unknown {
  if (!isPlain(p)) return p;
  const out: Record<string, unknown> = isPlain(cur) ? { ...cur } : {};
  for (const [k, v] of Object.entries(p)) {
    if (v === null) delete out[k];
    else out[k] = patch(out[k], v);
  }
  return out;
}

export interface MemoryServer {
  phone(memberId: string): MemoryPhone;
  join(member: Member): void;
  /** Raw content, for assertions. */
  dump<T>(coll: string): Record<string, T>;
  setNow(ms: number): void;
}
export interface MemoryPhone extends AlmanacData {
  setOnline(on: boolean): void;
}

export function memoryServer(opts: { members: Member[]; createdAt?: number; now?: number }): MemoryServer {
  const colls = new Map<string, Map<string, Row>>();
  const members = [...opts.members];
  const phones: { flush(coll?: string): void }[] = [];
  let now = opts.now ?? Date.UTC(2027, 0, 4, 12);
  let ids = 0;
  const rows = (coll: string) => {
    let c = colls.get(coll);
    if (!c) colls.set(coll, (c = new Map()));
    return c;
  };
  const tell = (coll?: string) => phones.forEach((p) => p.flush(coll));

  function phone(memberId: string): MemoryPhone {
    let online = true;
    const subs = new Map<string, Set<() => void>>();
    const peopleSubs = new Set<() => void>();
    let views = new Map<string, readonly AlmanacDoc<unknown>[]>();
    /** Offline: what this phone saw last, plus its own queued writes. */
    let frozen: Map<string, Map<string, Row>> | null = null;
    let queue: (() => void)[] = [];

    const source = (coll: string) => (frozen ? (frozen.get(coll) ?? new Map<string, Row>()) : rows(coll));
    const flush = (coll?: string) => {
      if (!online) return;
      if (coll === undefined) {
        views = new Map();
        subs.forEach((set) => set.forEach((fn) => fn()));
        peopleSubs.forEach((fn) => fn());
      } else {
        views.delete(coll);
        subs.get(coll)?.forEach((fn) => fn());
      }
    };
    phones.push({ flush });

    const view = (coll: string): readonly AlmanacDoc<unknown>[] => {
      const known = views.get(coll);
      if (known) return known;
      const all = [...source(coll).values()];
      const out = all
        .filter((r) => !r.isPrivate || r.createdBy === memberId)
        .map((r) => {
          const both = r.seal === undefined || new Set(all.filter((x) => x.seal === r.seal).map((x) => x.createdBy)).size > 1;
          const locked = !both && r.createdBy !== memberId;
          return { id: r.id, data: locked ? null : r.data, rev: r.rev, createdAt: r.createdAt, createdBy: r.createdBy, locked };
        })
        .sort((a, b) => (a.id < b.id ? -1 : 1));
      views.set(coll, out);
      return out;
    };

    const write = async (coll: string, id: string, next: (cur: unknown) => unknown, o: WriteOpts = {}): Promise<void> => {
      if (o.ifRev !== undefined) {
        await Promise.resolve();
        if (!online) throw new OfflineError();
        if ((rows(coll).get(id)?.rev ?? 0) !== o.ifRev) throw new ConflictError();
      }
      const apply = (target: Map<string, Row>) => {
        const cur = target.get(id);
        target.set(id, {
          id, data: structuredClone(next(cur?.data)), rev: (cur?.rev ?? 0) + 1, createdAt: cur?.createdAt ?? now,
          createdBy: cur?.createdBy ?? memberId, isPrivate: cur?.isPrivate ?? o.private ?? false, seal: cur?.seal ?? o.sealed,
        });
      };
      if (online) {
        apply(rows(coll));
        tell(coll);
      } else {
        if (!frozen!.has(coll)) frozen!.set(coll, new Map());
        apply(frozen!.get(coll)!);
        queue.push(() => apply(rows(coll)));
        views.delete(coll);
        subs.get(coll)?.forEach((fn) => fn());
      }
    };

    return {
      get: <T,>(coll: string, id: string) => view(coll).find((d) => d.id === id) as AlmanacDoc<T> | undefined,
      list: <T,>(coll: string) => view(coll) as readonly AlmanacDoc<T>[],
      load: async () => undefined,
      set: (coll, id, value, o) => write(coll, id, () => value, o),
      merge: (coll, id, p, o) => write(coll, id, (cur) => patch(cur, p), o),
      async del(coll, id) {
        rows(coll).delete(id);
        tell(coll);
      },
      subscribe(coll, cb) {
        if (!subs.has(coll)) subs.set(coll, new Set());
        subs.get(coll)!.add(cb);
        return () => subs.get(coll)?.delete(cb);
      },
      people(): People {
        const me = members.find((m) => m.id === memberId) ?? null;
        return { me, partner: members.find((m) => m.id !== memberId) ?? null, members, createdAt: opts.createdAt ?? now };
      },
      subscribePeople(cb) {
        peopleSubs.add(cb);
        return () => peopleSubs.delete(cb);
      },
      newId: () => `id${++ids}`,
      setOnline(on) {
        if (on === online) return;
        if (!on) {
          frozen = new Map([...colls].map(([k, v]) => [k, new Map(v)]));
          online = false;
          return;
        }
        online = true;
        frozen = null;
        const waiting = queue;
        queue = [];
        waiting.forEach((fn) => fn());
        tell();
      },
    };
  }

  return {
    phone,
    join(member) {
      members.push(member);
      tell();
    },
    dump: <T,>(coll: string) => Object.fromEntries([...rows(coll)].map(([id, r]) => [id, r.data])) as Record<string, T>,
    setNow(ms) {
      now = ms;
    },
  };
}
