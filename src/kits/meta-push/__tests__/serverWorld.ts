// A Raft's Durable Object and its D1 in miniature for the dispatcher tests: real SQLite (built into Node), a manual
// clock, plain maps for the documents and a scripted push service.
import { DEFAULT_PREFS, dayKeyAt, digestPlan, nextTimeOfDay, route } from '@/core/notify';
import { COLL, PushDispatcher, PushStore, d1Subs } from '../server';
import type { D1Like, NotifyLogic, NotifyPrefs, PushPayload, PushSubRow, SendOpts, SendResult, SqlLike } from '../server';
import migration from '../server/push_subscriptions.sql?raw';

interface Statement { all(...v: unknown[]): Record<string, unknown>[]; run(...v: unknown[]): unknown; columns(): unknown[] }
interface Database { exec(q: string): void; prepare(q: string): Statement }
interface Sqlite { DatabaseSync: new (path: string) => Database }

function memoryDb(): Database {
  // Through process, because bundlers rewrite the import of this young built-in.
  const node = (globalThis as unknown as { process: { getBuiltinModule(id: string): Sqlite } }).process;
  return new (node.getBuiltinModule('node:sqlite').DatabaseSync)(':memory:');
}
const query = (db: Database, q: string, v: unknown[]): Record<string, unknown>[] => {
  const s = db.prepare(q);
  if (s.columns().length > 0) return s.all(...v).map((r) => ({ ...r }));
  s.run(...v);
  return [];
};
export const memorySql = (): SqlLike => {
  const db = memoryDb();
  return { exec: (q, ...v) => { const rows = query(db, q, v); return { toArray: () => rows }; } };
};
/** The directory: the subscriptions, and the Worker's own table of signed-in devices, of which push reads one column. */
export const memoryD1 = (): D1Like & { signOut(device: string): void } => {
  const db = memoryDb();
  db.exec(migration);
  db.exec("CREATE TABLE devices (token_hash TEXT PRIMARY KEY); INSERT INTO devices VALUES ('d'), ('d1'), ('d2'), ('d3'), ('d4'), ('d9')");
  return {
    prepare: (q) => ({ bind: (...v) => ({ all: async () => ({ results: query(db, q, v) }), run: async () => query(db, q, v) }) }),
    signOut: (device) => void query(db, 'DELETE FROM devices WHERE token_hash = ?', [device]),
  };
};

export const logic: NotifyLogic = {
  route: (n, r, now) => route(n, r, now),
  digestPlan, dayKeyAt, nextTimeOfDay,
  sealedLine: (id) => `A sealed bottle ${id.length}`,
  defaultPrefs: DEFAULT_PREFS,
};

export const ORIGIN = 'https://raft.example';
export const HOUR = 3_600_000;
/** Wednesday 2026-12-23 14:00 in Lisbon. */
export const NOON = Date.UTC(2026, 11, 23, 14, 0);

export const subRow = (over: Partial<PushSubRow> = {}): PushSubRow => ({
  id: 's1', space_id: 'raft', member_id: 'b', device_id: 'd1', endpoint: 'https://web.push.apple.com/one', p256dh: 'p', auth: 'a',
  platform: 'ios', tz: 'Europe/Lisbon', created_at: NOON, updated_at: NOON, last_ok_at: null, fail_count: 0, backoff_until: null, ...over,
});

type Answer = Partial<SendResult> & { status: number; /** how long the push service takes */ takes?: number };
export interface Sent { sub: string; payload: PushPayload; opts: SendOpts; at: number }

export function world(start = NOON) {
  const docs = new Map<string, Map<string, unknown>>();
  /** Private or still sealed: 'coll/id' and the one member who can read it. */
  const hidden = new Map<string, string>();
  const readable = (coll: string, id: string, viewer: string) => (hidden.get(`${coll}/${id}`) ?? viewer) === viewer;
  const sent: Sent[] = [];
  const present = new Set<string>();
  const answers: Answer[] = [];
  /** `during` runs while a push is on its way; `answer` speaks for one phone before the queue of answers does. */
  const service: { during?: () => void | Promise<void>; answer?: (sub: string) => Answer | undefined } = {};
  const clock = { now: start };
  let alarm: number | null = null;
  let ids = 0;
  const sql = memorySql();
  const store = new PushStore(sql);
  const d1 = memoryD1();
  const subs = d1Subs(d1);
  const vapid = { on: true };

  const host = {
    spaceId: 'raft', origin: ORIGIN, store, subs,
    now: () => clock.now,
    members: () => [{ id: 'a', name: 'Alexandra Long' }, { id: 'b', name: 'Bo' }],
    getDoc: (coll: string, id: string, viewer: string) => (readable(coll, id, viewer) ? docs.get(coll)?.get(id) ?? null : null),
    listDocs: (coll: string, viewer: string) => [...(docs.get(coll) ?? [])].filter(([id]) => readable(coll, id, viewer)).map(([id, data]) => ({ id, data })),
    isForeground: (m: string) => present.has(m),
    get send() {
      return vapid.on
        ? async (sub: PushSubRow, payload: PushPayload, opts: SendOpts): Promise<SendResult> => {
            sent.push({ sub: sub.id, payload, opts, at: clock.now });
            const { takes = 0, ...answer }: Answer = service.answer?.(sub.id) ?? answers.shift() ?? { status: 201 };
            await service.during?.();
            clock.now += takes;
            return { retryAfterMs: null, ...answer };
          }
        : null;
    },
    requestAlarm: (at: number) => {
      alarm = alarm === null ? at : Math.min(alarm, at);
    },
    newId: () => `id${++ids}`,
  };
  const push = new PushDispatcher(host, logic);

  const write = (coll: string, id: string, data: unknown, onlyFor?: string): void => {
    if (onlyFor) hidden.set(`${coll}/${id}`, onlyFor);
    else hidden.delete(`${coll}/${id}`);
    if (!docs.has(coll)) docs.set(coll, new Map());
    if (data === null) docs.get(coll)!.delete(id);
    else docs.get(coll)!.set(id, data);
    push.onDocChange(coll, id);
  };
  return {
    docs, sent, present, answers, service, clock, sql, store, subs, signOut: d1.signOut, push, vapid, write,
    alarmAt: () => alarm,
    /** Let time pass, firing the one alarm whenever it is due. */
    async until(at: number): Promise<void> {
      for (let guard = 0; alarm !== null && alarm <= at; guard++) {
        if (guard > 500) throw new Error('the alarm never rests');
        clock.now = Math.max(clock.now, alarm);
        alarm = null;
        await push.onAlarm();
      }
      clock.now = at;
    },
    async pass(ms: number): Promise<void> {
      await this.until(clock.now + ms);
    },
    prefs(memberId: string, over: Partial<NotifyPrefs>): void {
      write(COLL.prefs, memberId, { v: 1, updatedAt: clock.now, ...DEFAULT_PREFS, ...over }, memberId); // private, as the app writes it
    },
    /** What notify.send() leaves behind: the core inbox item and the kit's extra. */
    send(id: string, over: { from?: string; to?: string; cls?: 'partner' | 'turn' | 'app'; kind?: string; title?: string; body?: string; actionable?: boolean; sealed?: boolean; resolvedAt?: number; at?: number; moduleId?: string } = {}): void {
      const { from = 'a', to = 'b', cls = 'partner', kind = cls === 'turn' ? 'match.turn' : 'note.new', title = `Bottle ${id}`, body, sealed = false, at = clock.now, resolvedAt, moduleId = 'm' } = over;
      const extra = { v: 1, id, to, from, cls, kind, moduleId, key: id, actionable: over.actionable ?? cls !== 'app', sealed, count: 1, at, firstAt: at, ...(resolvedAt ? { resolvedAt } : {}) };
      write(COLL.extras, id, extra);
      write(COLL.inbox, id, { v: 1, to, from, feature: moduleId, kind: cls === 'turn' ? 'turn' : 'info', title, body: body ?? null, link: '/f/m', key: id, at, readAt: null });
    },
    resolve(id: string): void {
      write(COLL.extras, id, { ...(docs.get(COLL.extras)!.get(id) as object), resolvedAt: clock.now });
    },
    titles: (): string[] => sent.map((s) => s.payload.notification.title),
    verdicts: (m = 'b'): string[] => push.recent(m).map((r) => `${r.kind} ${r.how} ${r.reason}${r.statuses ? ` ${r.statuses}` : ''}`).reverse(),
  };
}
