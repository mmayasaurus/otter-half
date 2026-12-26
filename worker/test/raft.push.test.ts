// The real Durable Object with the real push code, in Node: what reaches a lock screen follows the same privacy rule as
// every read of a document, and a push problem stays a push problem. Only Cloudflare, the push service and the clock
// are stand-ins; every push is decrypted with the phone's own key.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WireOp } from '../../src/core/sdk/protocol';
import type { AppEnv } from '../src/env';
import { RaftRoom } from '../src/raft';
import { d1, directory, newPhone, newVapid, objectStorage } from './standins';

const NOON = Date.UTC(2026, 5, 10, 12);
const HOUR = 3_600_000;
const RAFT = { spaceId: 'raft', members: [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Bo' }] };

interface Push { to: string; title: string; badge: unknown }

async function world() {
  const vapid = await newVapid();
  const phones = { a: await newPhone(), b: await newPhone() };
  const db = directory();
  db.exec("INSERT INTO spaces (id, name, created_at) VALUES ('raft', 'Raft', 0)");
  for (const id of ['a', 'b'] as const) {
    db.exec(`INSERT INTO members (id, space_id, slot, name, color, otter, joined_at) VALUES ('${id}', 'raft', ${id === 'a' ? 0 : 1}, '${id}', '#112233', '{}', 0)`);
    db.exec(`INSERT INTO devices (token_hash, space_id, member_id, created_at, last_seen) VALUES ('phone-${id}', 'raft', '${id}', 0, 0)`);
    db.prepare(`INSERT INTO push_subscriptions (id, space_id, member_id, device_id, endpoint, p256dh, auth, platform, tz, created_at, updated_at, fail_count)
      VALUES (?, 'raft', ?, ?, ?, ?, ?, 'ios', 'Europe/Lisbon', 0, 0, 0)`).run(`sub-${id}`, id, `phone-${id}`, `https://web.push.apple.com/${id}`, phones[id].keys.p256dh, phones[id].keys.auth);
  }
  const disk = objectStorage();
  const waiting: Promise<unknown>[] = [];
  const ctx = {
    storage: disk.storage,
    waitUntil: (p: Promise<unknown>) => void waiting.push(p),
    blockConcurrencyWhile: (run: () => Promise<unknown>) => {
      const p = run();
      waiting.push(p);
      return p;
    },
    getWebSockets: () => [], setWebSocketAutoResponse: () => undefined, getWebSocketAutoResponseTimestamp: () => null,
  };
  const settled = async (): Promise<void> => {
    while (waiting.length > 0) await waiting.shift();
  };
  const env = { DB: d1(db), APP_ORIGIN: 'https://raft.example', ...vapid } as unknown as AppEnv;
  const room = new RaftRoom(ctx as unknown as DurableObjectState, env);
  await settled();
  for (const id of ['a', 'b']) await room.pushChanged(RAFT, id);

  const pushes: Push[] = [];
  /** Runs while a push is on its way. */
  const service: { during?: () => Promise<void> } = {};
  vi.stubGlobal('fetch', async (url: string, init: { body: Uint8Array }) => {
    const to = url.at(-1) as 'a' | 'b';
    const payload = (await phones[to].read(new Uint8Array(init.body))) as { notification: { title: string }; app_badge?: unknown };
    pushes.push({ to, title: payload.notification.title, badge: payload.app_badge });
    await service.during?.();
    return new Response(null, { status: 201 });
  });

  let writes = 0;
  const write = async (member: string, ...ops: WireOp[]): Promise<void> => {
    const { code } = await room.batch(member, { id: `w${++writes}`, ops });
    expect(code).toBeNull();
    await settled();
  };
  return {
    room, disk, pushes, service, write, settled,
    /** A core item from a to b. */
    item: (over: object = {}) => ({ v: 1, to: 'b', from: 'a', feature: 'x', kind: 'info', title: 'SECRET', body: 'SECRET', link: '/f/x', key: null, at: Date.now(), readAt: null, ...over }),
    async pass(ms: number): Promise<void> {
      const end = Date.now() + ms;
      for (;;) {
        await settled();
        const at = disk.alarm();
        if (at === null || at > end) break;
        vi.setSystemTime(Math.max(at, Date.now()));
        disk.takeAlarm();
        await room.alarm();
      }
      vi.setSystemTime(end);
    },
    log: async (member: string): Promise<{ how: string; reason: string }[]> => JSON.parse(await room.pushLog(member)).rows,
  };
}

let w: Awaited<ReturnType<typeof world>>;
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOON });
  vi.stubGlobal('WebSocketRequestResponsePair', class {});
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  w = await world();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a push knows only what its reader may see', () => {
  it('a shared bottle rings', async () => {
    await w.write('a', { op: 'set', coll: 'core.inbox', id: 'n1', data: w.item({ title: 'Hello' }) });
    await w.pass(HOUR);
    expect(w.pushes).toMatchObject([{ to: 'b', title: 'Hello' }]);
    expect(errors).not.toHaveBeenCalled();
  });

  it('one that its author keeps private does not, nor does it count on the badge', async () => {
    await w.write('a', { op: 'set', coll: 'core.inbox', id: 'n1', data: w.item({ kind: 'turn' }), private: true });
    await w.pass(HOUR);
    expect([w.pushes, await w.log('b')]).toEqual([[], []]);
    await w.write('a', { op: 'set', coll: 'core.inbox', id: 'n2', data: w.item({ kind: 'turn', title: 'Open' }) });
    await w.pass(HOUR);
    expect(w.pushes).toEqual([{ to: 'b', title: 'Open', badge: 1 }]);
  });

  it('a sealed one waits until both sides are in, then it rings', async () => {
    await w.write('a', { op: 'set', coll: 'core.inbox', id: 'n1', data: w.item({ title: 'Mine' }), sealed: 'both' });
    await w.pass(HOUR);
    expect(w.pushes).toEqual([]);
    await w.write('b', { op: 'set', coll: 'core.inbox', id: 'n2', data: w.item({ title: 'Yours', from: 'b', to: 'a' }), sealed: 'both' });
    await w.pass(HOUR);
    expect(w.pushes.map((p) => [p.to, p.title]).sort()).toEqual([['a', 'Yours'], ['b', 'Mine']]);
  });

  it('nobody sets the partner’s switches in secret; my own private settings count', async () => {
    const off = { v: 1, classes: { partner: false, turn: false, app: false } };
    await w.write('a', { op: 'set', coll: 'meta-notify.prefs', id: 'b', data: off, private: true });
    await w.write('a', { op: 'set', coll: 'core.inbox', id: 'n1', data: w.item({ title: 'Still rings' }) });
    await w.pass(HOUR);
    expect(w.pushes.map((p) => p.title)).toEqual(['Still rings']);
    await w.write('a', { op: 'set', coll: 'meta-notify.prefs', id: 'a', data: off, private: true });
    await w.write('b', { op: 'set', coll: 'core.inbox', id: 'n2', data: w.item({ from: 'b', to: 'a' }) });
    await w.pass(HOUR);
    expect(w.pushes).toHaveLength(1);
    expect(await w.log('a')).toMatchObject([{ how: 'inbox-only', reason: 'class-off' }]);
  });
});

describe('a push problem stays a push problem', () => {
  it('damaged tables: the alarm goes through, and the log says why', async () => {
    await w.write('a', { op: 'set', coll: 'core.inbox', id: 'n1', data: w.item() });
    w.disk.storage.sql.exec('ALTER TABLE push_retry RENAME COLUMN member_id TO gone');
    vi.setSystemTime(NOON + 5_000);
    await expect(w.room.alarm()).resolves.toBeUndefined();
    expect(errors.mock.calls.map(([line]: unknown[]) => JSON.parse(String(line)))).toMatchObject([{ where: 'push', message: expect.stringContaining('member_id') }]);
    await w.write('a', { op: 'set', coll: 'x.notes', id: 'still', data: { works: true } });
  });

  it('the Raft is deleted while a push is on its way: nothing follows, nothing comes back', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const id of ['n1', 'n2', 'n3']) await w.write('a', { op: 'set', coll: 'core.inbox', id, data: w.item() });
    w.service.during = () => w.room.destroy();
    await w.pass(HOUR);
    expect(w.pushes).toHaveLength(1);
    expect(w.disk.tables()).toEqual([]);
    expect(w.disk.alarm()).toBeNull();
    expect([errors.mock.calls, warn.mock.calls]).toEqual([[], []]);
  });
});
