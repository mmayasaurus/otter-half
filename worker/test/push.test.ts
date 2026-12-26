// The push routes and every place that deletes subscriptions, against the real migrations on Node's SQLite. Here the
// Worker has keys, made for each run: the shared local Worker has none (api.test.ts covers it in that state). What the
// Durable Object then does with a subscription is tested in raft.push.test.ts and in src/kits/meta-push/__tests__.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AppEnv } from '../src/env';
import app from '../src/index';
import { b64u, d1, directory, newPhone, newVapid, type VapidEnv } from './standins';

let vapid: VapidEnv;
let phoneKeys: { p256dh: string; auth: string };
beforeAll(async () => {
  vapid = await newVapid();
  phoneKeys = (await newPhone()).keys;
});

let phones = 0;
const phone = (over: object = {}) => ({
  endpoint: `https://web.push.apple.com/${++phones}`, keys: phoneKeys, platform: 'ios', tz: 'Europe/Lisbon', ...over,
});

interface Party { token: string; member: { id: string; name: string } }

function server(o: { keys?: boolean | VapidEnv; table?: boolean } = {}) {
  const db = directory({ push: o.table });
  /** What the Raft's Durable Object was told. */
  const told: unknown[][] = [];
  const tell = (what: string) => async (...args: unknown[]) => void told.push([what, ...args]);
  const raft = {
    notifySpace: async () => undefined, dropDevice: tell('dropDevice'), destroy: tell('destroy'), pushChanged: tell('pushChanged'),
    pushLog: async (member: string) => JSON.stringify({ rows: [{ of: member }] }),
  };
  const env = {
    DB: d1(db), RAFT: { idFromName: (id: string) => id, get: () => raft }, DEV: '1',
    ALLOWED_ORIGINS: 'https://raft.example', APP_ORIGIN: 'https://raft.example', ...(o.keys === false ? {} : typeof o.keys === 'object' ? o.keys : vapid),
  } as unknown as AppEnv;
  const call = async (method: string, path: string, token?: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(
      path,
      {
        method, headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body instanceof ReadableStream ? { body, duplex: 'half' } : body === undefined ? {} : { body: JSON.stringify(body) }),
      } as RequestInit,
      env,
      { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext,
    );
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
  };
  return {
    db, env, told, call,
    pair: async (): Promise<{ spaceId: string; a: Party; b: Party }> => (await call('POST', '/api/dev/pair', undefined, {})).body,
    subscribe: async (who: Party, over?: object) => call('PUT', '/api/push/sub', who.token, phone(over)),
    /** The members whose phones may ring, one entry per phone. */
    ringing: () => (db.prepare('SELECT member_id FROM push_subscriptions ORDER BY created_at, rowid').all() as { member_id: string }[]).map((r) => r.member_id),
  };
}
type Server = ReturnType<typeof server>;

/** Signs in twelve more devices as `who`: the first one is pushed out. */
async function crowdOut(s: Server, who: Party): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const { code } = (await s.call('POST', '/api/devices/link', who.token)).body;
    s.db.prepare('UPDATE devices SET last_seen = last_seen - 1000').run(); // the newest is the one used last
    expect((await s.call('POST', '/api/devices/claim', undefined, { code })).status).toBe(201);
  }
  expect((await s.call('GET', '/api/me', who.token)).status).toBe(401);
}

describe('push routes', () => {
  it('hands out the public key, and nothing without a sign-in', async () => {
    const s = server();
    expect(await s.call('GET', '/api/push/key')).toMatchObject({ status: 200, body: { key: vapid.VAPID_PUBLIC_KEY } });
    for (const [method, path] of [['PUT', '/api/push/sub'], ['DELETE', '/api/push/sub'], ['GET', '/api/push/debug']] as const) {
      expect((await s.call(method, path)).status).toBe(401);
    }
  });

  it('keeps one subscription per phone and tells the Raft, names included', async () => {
    const s = server();
    const { spaceId, a, b } = await s.pair();
    expect(await s.subscribe(b)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await s.subscribe(b, { endpoint: 'https://web.push.apple.com/moved' })).toMatchObject({ status: 200 });
    expect(s.db.prepare('SELECT space_id, member_id, endpoint FROM push_subscriptions').all().map((r) => ({ ...r }))).toEqual([
      { space_id: spaceId, member_id: b.member.id, endpoint: 'https://web.push.apple.com/moved' },
    ]);
    const members = [a, b].map(({ member: { id, name } }) => ({ id, name }));
    expect(s.told).toEqual([['pushChanged', { spaceId, members }, b.member.id], ['pushChanged', { spaceId, members }, b.member.id]]);
  });

  it('refuses what is not a phone at a known push service', async () => {
    const s = server();
    const { b } = await s.pair();
    for (const over of [{ endpoint: 'https://example.com/x' }, { endpoint: 'http://web.push.apple.com/x' }, { keys: { p256dh: 'AAAA', auth: 'AAAA' } }, { platform: 'toaster' }]) {
      expect((await s.subscribe(b, over)).status).toBe(400);
    }
    expect((await s.call('PUT', '/api/push/sub', b.token)).status).toBe(400);
    expect([s.ringing(), s.told]).toEqual([[], []]);
  });

  it('limits how often one phone may register', async () => {
    const s = server();
    const { b } = await s.pair();
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) statuses.push((await s.call('PUT', '/api/push/sub', b.token, phone(), { 'x-oh-test-client': 'push' })).status);
    expect([statuses[59], statuses[60]]).toEqual([200, 429]);
  });

  it('switches off this phone only; twice is fine', async () => {
    const s = server();
    const { a, b } = await s.pair();
    await s.subscribe(a);
    await s.subscribe(b);
    for (let i = 0; i < 2; i++) expect((await s.call('DELETE', '/api/push/sub', b.token)).status).toBe(204);
    expect(s.ringing()).toEqual([a.member.id]);
    expect(s.told.at(-1)).toMatchObject(['pushChanged', {}, b.member.id]);
  });

  it('answers only the caller’s own log', async () => {
    const s = server();
    const { b } = await s.pair();
    expect((await s.call('GET', '/api/push/debug', b.token)).body).toEqual({ rows: [{ of: b.member.id }] });
  });
});

describe('subscriptions go with the phone and with the Raft', () => {
  it('signing out', async () => {
    const s = server();
    const { a, b } = await s.pair();
    await s.subscribe(a);
    await s.subscribe(b);
    expect((await s.call('DELETE', '/api/devices/current', b.token)).status).toBe(200);
    expect(s.ringing()).toEqual([a.member.id]);
    expect((await s.call('GET', '/api/me', b.token)).status).toBe(401);
  });

  it('a phone pushed out by the device limit', async () => {
    const s = server();
    const { a, b } = await s.pair();
    await s.subscribe(a);
    await s.subscribe(b);
    await crowdOut(s, b);
    expect(s.ringing()).toEqual([a.member.id]);
  });

  it('deleting the Raft, and only that one', async () => {
    const s = server();
    const [{ spaceId, a, b }, other] = [await s.pair(), await s.pair()];
    for (const who of [a, b, other.a]) await s.subscribe(who);
    expect((await s.call('DELETE', `/api/space?confirm=${spaceId}`, a.token)).status).toBe(200);
    expect(s.ringing()).toEqual([other.a.member.id]);
  });

  it.each([
    ['signs out', async (s: Server, who: Party) => void (await s.call('DELETE', '/api/devices/current', who.token))],
    ['is pushed out by the device limit', crowdOut],
  ])('a registration that is still on its way when the phone %s leaves nothing behind', async (_, leave) => {
    const s = server();
    const { b } = await s.pair();
    let arrive = (_body: string): void => undefined;
    const slow = new ReadableStream({
      start(c) {
        arrive = (body) => {
          c.enqueue(new TextEncoder().encode(body));
          c.close();
        };
      },
    });
    // the sign-in was checked, then the connection stalls: the rest of the request comes after the phone has left
    const signedInOnce = vi.spyOn(s.env.DB, 'prepare');
    const late = s.call('PUT', '/api/push/sub', b.token, slow);
    await vi.waitFor(() => expect(signedInOnce).toHaveBeenCalled());
    await leave(s, b);
    s.told.length = 0;
    arrive(JSON.stringify(phone()));
    expect(await late).toMatchObject({ status: 401, body: { error: { code: 'unauthorized' } } });
    expect([s.ringing(), s.told]).toEqual([[], []]);
  });

  it('a phone stays signed in when its subscription could not be dropped', async () => {
    const s = server();
    const { b } = await s.pair();
    await s.subscribe(b);
    s.db.exec("CREATE TRIGGER stuck BEFORE DELETE ON push_subscriptions BEGIN SELECT RAISE(ABORT, 'stuck'); END");
    expect((await s.call('DELETE', '/api/devices/current', b.token)).status).toBe(500);
    expect((await s.call('GET', '/api/me', b.token)).status).toBe(200); // so it can be tried again
  });
});

it('two keys that do not belong together count as no keys, and the log says so', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const s = server({ keys: { ...vapid, VAPID_PRIVATE_JWK: (await newVapid()).VAPID_PRIVATE_JWK } });
  const { b } = await s.pair();
  const refusal = { status: 503, body: { error: { code: 'push-not-configured' } } };
  expect(await s.call('GET', '/api/push/key')).toMatchObject(refusal);
  expect(await s.subscribe(b)).toMatchObject(refusal);
  expect([s.ringing(), s.told]).toEqual([[], []]);
  expect(String(error.mock.calls[0])).toContain('not a pair');
  error.mockRestore();
});

describe.each([
  ['no keys', { keys: false, table: true }],
  ['no keys and no table', { keys: false, table: false }],
])('a server without push: %s', (_, o) => {
  it('says so, and keeps nothing', async () => {
    const s = server(o);
    const { b } = await s.pair();
    const refusal = { status: 503, body: { error: { code: 'push-not-configured' } } };
    expect(await s.call('GET', '/api/push/key')).toMatchObject(refusal);
    expect(await s.subscribe(b)).toMatchObject(refusal);
    expect((await s.call('DELETE', '/api/push/sub', b.token)).status).toBe(204);
    if (o.table) expect(s.ringing()).toEqual([]);
    expect(s.told).toEqual([]);
  });

  it('signs out, trims devices and deletes Rafts as ever', async () => {
    const s = server(o);
    const { spaceId, a, b } = await s.pair();
    await crowdOut(s, b);
    const second = await s.pair();
    expect((await s.call('DELETE', '/api/devices/current', second.b.token)).status).toBe(200);
    expect((await s.call('GET', '/api/me', second.b.token)).status).toBe(401);
    expect((await s.call('DELETE', `/api/space?confirm=${spaceId}`, a.token)).status).toBe(200);
    expect((await s.call('GET', '/api/me', a.token)).status).toBe(401);
  });
});
