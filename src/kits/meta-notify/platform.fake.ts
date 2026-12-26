// An in-memory Raft of two phones for tests and the demo page: one shared store, private documents, an outbox per
// phone, a manual clock, and the same section 11 behaviour the live services have.
import type { DeviceStore, FakePhone, FakeRaft, FakeRaftOptions } from './platform.fake.types';
import { activityColl, CORE_INBOX } from './config';
import { fnv1a } from './logic/ids';
import { addMonths, utcMonth } from './logic/time';
import type { Person, StoreDoc } from './platform';

type Json = Record<string, unknown>;
interface Row { data: Json; owner: string | null; author: string; maker?: string; seq: number }
type Write = { coll: string; id: string; by: string; apply(prev: Row | undefined): Row | undefined };

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** RFC 7386 merge patch: null removes a key. */
export function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isObject(patch)) return patch;
  const out: Json = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function createFakeRaft(options: FakeRaftOptions): FakeRaft {
  const clock = { now: options.startAt, seq: 0, timers: new Map<number, { at: number; fn: () => void }>() };
  /** The demo page runs on the real clock, shifted to `startAt`; tests stand still until advance(). */
  const opened = Date.now();
  const nowMs = (): number => (options.realTime ? clock.now + Date.now() - opened : clock.now);
  const server = new Map<string, Map<string, Row>>();
  const phones: FakePhone[] = [];

  const rowsOf = (coll: string): Map<string, Row> => {
    let rows = server.get(coll);
    if (!rows) server.set(coll, (rows = new Map()));
    return rows;
  };

  /** False: refused. Another member's private document cannot be read, changed or replaced. */
  function commit(w: Write): boolean {
    const rows = rowsOf(w.coll);
    const prev = rows.get(w.id);
    if (prev && prev.owner !== null && prev.owner !== w.by) return false;
    const next = w.apply(prev);
    if (next) rows.set(w.id, { ...next, maker: prev?.maker ?? w.by, seq: ++clock.seq });
    else rows.delete(w.id);
    return true;
  }

  function announce(coll: string): void {
    for (const phone of phones) if (phone.isOnline()) phone.receive(coll);
  }

  function createPhone(me: Person, partner: Person | null, device: DeviceStore): FakePhone {
    /** What this phone has: the server's rows it may see as of the last sync, plus its own unsent writes. */
    const base = new Map<string, Map<string, Row>>();
    const outbox: Write[] = [];
    const lists = new Map<string, readonly StoreDoc[]>();
    const subs = new Map<string, Set<() => void>>();
    const onlineSubs = new Set<() => void>();
    const visibilitySubs = new Set<(visible: boolean) => void>();
    const pathSubs = new Set<() => void>();
    let online = true;
    let visible = true;
    let path = options.path ?? '/';
    let ids = 0;

    const pull = (coll: string): void => {
      const seen = new Map<string, Row>();
      for (const [id, row] of rowsOf(coll)) if (row.owner === null || row.owner === me.id) seen.set(id, row);
      base.set(coll, seen);
    };
    const changed = (coll: string): void => {
      lists.delete(coll);
      for (const cb of [...(subs.get(coll) ?? [])]) cb();
    };
    const view = (coll: string): readonly StoreDoc[] => {
      const cached = lists.get(coll);
      if (cached) return cached;
      const rows = new Map(base.get(coll) ?? []);
      const pending = new Set<string>();
      for (const w of outbox) {
        if (w.coll !== coll) continue;
        const prev = rows.get(w.id);
        const next = w.apply(prev);
        if (next) rows.set(w.id, { ...next, maker: prev?.maker ?? me.id });
        else rows.delete(w.id);
        pending.add(w.id);
      }
      const list = [...rows].map(([id, row]) => ({ id, data: row.data, pending: pending.has(id), createdBy: row.maker }))
        .sort((a, b) => (a.id < b.id ? -1 : 1));
      lists.set(coll, list);
      return list;
    };
    const write = async (change: Omit<Write, 'by'>): Promise<void> => {
      const w: Write = { ...change, by: me.id };
      if (online) {
        if (!commit(w)) phone.refused.push(`${w.coll}/${w.id}`);
        pull(w.coll);
        changed(w.coll);
        announce(w.coll);
      } else {
        outbox.push(w);
        changed(w.coll);
      }
    };
    const put = (coll: string, id: string, data: object, isPrivate = false): Promise<void> => {
      const body = clone(data) as Json;
      return write({ coll, id, apply: (prev) => ({ data: body, owner: prev ? prev.owner : isPrivate ? me.id : null, author: me.id, seq: 0 }) });
    };
    const patch = (coll: string, id: string, change: object, isPrivate = false): Promise<void> => {
      const body = clone(change);
      return write({ coll, id, apply: (prev) => ({ data: mergePatch(prev?.data, body) as Json, owner: prev ? prev.owner : isPrivate ? me.id : null, author: me.id, seq: 0 }) });
    };
    const get = <T>(coll: string, id: string): StoreDoc<T> | undefined => view(coll).find((d) => d.id === id) as StoreDoc<T> | undefined;
    const collapseId = (to: string, key: string): string => `${to}.${fnv1a(key)}k`;
    const newId = (): string => `${String(nowMs()).padStart(14, '0')}${me.id}${String(++ids).padStart(3, '0')}`;

    const phone: FakePhone = {
      person: me,
      me: () => me,
      partner: () => partner,
      raftName: () => options.raftName ?? '',
      raftCreatedAt: () => options.createdAt ?? options.startAt,
      subscribeSession: () => () => undefined,
      now: () => nowMs(),
      tz: () => options.tz?.[me.id] ?? 'UTC',
      newId,
      later(fn, ms) {
        if (options.realTime) {
          const timer = setTimeout(fn, Math.min(Math.max(0, ms), 2_000_000_000));
          return () => clearTimeout(timer);
        }
        const id = ++clock.seq;
        clock.timers.set(id, { at: clock.now + Math.max(0, ms), fn });
        return () => {
          clock.timers.delete(id);
        };
      },
      get,
      list: <T>(coll: string) => view(coll) as readonly StoreDoc<T>[],
      isLoading: () => false,
      async load(coll) {
        if (!base.has(coll) && online) {
          pull(coll);
          if (base.get(coll)!.size > 0) changed(coll);
        }
      },
      subscribe(coll, cb) {
        let set = subs.get(coll);
        if (!set) subs.set(coll, (set = new Set()));
        set.add(cb);
        return () => {
          set.delete(cb);
        };
      },
      set: (coll, id, data, opts) => put(coll, id, data, opts?.private),
      async claim(coll, id, data) {
        if (!online || rowsOf(coll).has(id)) return false;
        await put(coll, id, data, true);
        return true;
      },
      merge: (coll, id, change, opts) => patch(coll, id, change, opts?.private),
      inc: (coll, id, field, by) => write({
        coll, id,
        apply: (prev) => ({
          data: { ...prev?.data, [field]: Number(prev?.data[field] ?? 0) + by }, owner: prev?.owner ?? null, author: me.id, seq: 0,
        }),
      }),
      del: (coll, id) => write({ coll, id, apply: () => undefined }),

      async sendItem(to, item) {
        const target = to === 'me' ? me : partner;
        if (!target) return null;
        const id = collapseId(target.id, item.key);
        await put(CORE_INBOX, id, {
          v: 1, to: target.id, from: me.id, feature: item.feature, kind: item.kind, title: item.title, body: item.body ?? null,
          link: item.link, key: item.key, at: nowMs(), readAt: null,
        });
        return id;
      },
      async markItemRead(id) {
        const doc = get<{ readAt?: number | null }>(CORE_INBOX, id);
        if (doc && doc.data.readAt == null) await patch(CORE_INBOX, id, { readAt: nowMs() });
      },
      async sweepItems() {
        for (const doc of view(CORE_INBOX) as readonly StoreDoc<{ to: string; at: number; readAt: number | null }>[]) {
          const { to, at, readAt } = doc.data;
          const stale = readAt != null ? nowMs() - readAt >= 7 * 86_400_000 : nowMs() - at >= 30 * 86_400_000;
          if (to === me.id && stale) await phone.del(CORE_INBOX, doc.id);
        }
      },
      async postActivity(post) {
        const month = utcMonth(nowMs());
        const id = post.key ? `a.${fnv1a(post.key)}` : newId();
        if (post.key && [month, addMonths(month, -1)].some((m) => get(activityColl(m), id))) return null;
        await put(activityColl(month), id, {
          by: me.id, feature: post.feature, text: post.text, icon: post.icon ?? null, link: post.link ?? `/f/${post.feature}`,
          together: post.together === true, at: nowMs(), key: post.key ?? null,
        });
        return id;
      },
      removeActivity: (item) => phone.del(activityColl(utcMonth(item.at)), item.id),

      online: () => online,
      settled: () => online,
      subscribeOnline(cb) {
        onlineSubs.add(cb);
        return () => {
          onlineSubs.delete(cb);
        };
      },
      foreground: () => visible,
      onVisibility(cb) {
        visibilitySubs.add(cb);
        return () => {
          visibilitySubs.delete(cb);
        };
      },
      path: () => path,
      go(next) {
        path = next;
        phone.visited.push(next);
        for (const cb of [...pathSubs]) cb();
      },
      getPref: <T>(key: string, fallback: T) => (key in device ? (device[key] as T) : fallback),
      setPref(key, value) {
        device[key] = value;
      },
      cue: (kind) => {
        phone.cues.push(kind);
        options.onCue?.(kind);
      },
      featureIcon: (moduleId) => options.icons?.[moduleId] ?? null,
      findShareResolver: () => Promise.resolve(options.resolver ?? null),

      cues: [],
      visited: [],
      refused: [],
      isOnline: () => online,
      receive(coll) {
        pull(coll);
        changed(coll);
      },
      setOnline(next) {
        online = next;
        if (next) {
          const colls = new Set(outbox.map((w) => w.coll));
          for (const w of outbox.splice(0)) if (!commit(w)) phone.refused.push(`${w.coll}/${w.id}`);
          for (const coll of new Set([...server.keys(), ...base.keys()])) {
            pull(coll);
            changed(coll);
          }
          for (const coll of colls) announce(coll);
        }
        for (const cb of [...onlineSubs]) cb();
      },
      setVisible(next) {
        visible = next;
        for (const cb of [...visibilitySubs]) cb(next);
      },
      onPath(cb) {
        pathSubs.add(cb);
        return () => {
          pathSubs.delete(cb);
        };
      },
    };
    return phone;
  }

  const [first, second] = options.members;
  const a = createPhone(first, second ?? null, {});
  phones.push(a);
  const b = second ? createPhone(second, first, {}) : null;
  if (b) phones.push(b);

  return {
    a,
    b: b as FakePhone,
    now: nowMs,
    secondDevice(of) {
      const phone = createPhone(of.person, of.partner(), {});
      phones.push(phone);
      return phone;
    },
    async advance(ms) {
      const end = clock.now + ms;
      await settle();
      for (;;) {
        const due = [...clock.timers].filter(([, timer]) => timer.at <= end).sort((x, y) => x[1].at - y[1].at || x[0] - y[0])[0];
        if (!due) break;
        clock.timers.delete(due[0]);
        clock.now = Math.max(clock.now, due[1].at);
        due[1].fn();
        await settle();
      }
      clock.now = end;
      await settle();
    },
    settle,
    setNow(ms) {
      clock.now = ms;
    },
    documents(coll) {
      return [...rowsOf(coll)].map(([id, row]) => ({ id, data: row.data, owner: row.owner }));
    },
    sharedJson() {
      const out: Record<string, unknown> = {};
      for (const [coll, rows] of server) {
        for (const [id, row] of rows) if (row.owner === null) out[`${coll}/${id}`] = row.data;
      }
      return JSON.stringify(out);
    },
  };
}

/** Let every promise that is already on its way finish. */
async function settle(): Promise<void> {
  for (let i = 0; i < 40; i++) await Promise.resolve();
}
