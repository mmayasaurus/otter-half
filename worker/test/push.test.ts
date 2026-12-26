// The push routes and every place that deletes subscriptions, against the real migrations on Node's SQLite. Here the
// Worker has keys, made for each run: the shared local Worker has none (api.test.ts covers it in that state). What the
// Durable Object then does with a subscription is tested in src/kits/meta-push/__tests__.
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AppEnv } from '../src/env';
import app from '../src/index';

type Row = Record<string, unknown>;
const MIGRATIONS = fileURLToPath(new URL('../migrations/', import.meta.url).href);
const SQL = readdirSync(MIGRATIONS).sort().map((name) => readFileSync(MIGRATIONS + name, 'utf8'));
const PUSH_TABLE = /push_subscriptions/;

/** As much of D1 as the Worker uses, errors included. */
function d1(db: DatabaseSync) {
  const statement = (query: string, values: SQLInputValue[] = []) => {
    const exec = (): { results: Row[]; meta: { changes: number } } => {
      try {
        const s = db.prepare(query);
        // Node does not count ?1, ?2 as positions
        const args = /\?\d/.test(query) ? [Object.fromEntries(values.map((v, i) => [`?${i + 1}`, v]))] : values;
        if (s.columns().length > 0) return { results: s.all(...(args as SQLInputValue[])) as Row[], meta: { changes: 0 } };
        return { results: [], meta: { changes: Number(s.run(...(args as SQLInputValue[])).changes) } };
      } catch (err) {
        throw new Error(`D1_ERROR: ${(err as Error).message}: SQLITE_ERROR`);
      }
    };
    return {
      exec,
      bind: (...next: SQLInputValue[]) => statement(query, next),
      run: async () => exec(),
      all: async () => exec(),
      first: async () => exec().results[0] ?? null,
    };
  };
  return {
    prepare: (query: string) => statement(query),
    async batch(list: { exec(): unknown }[]) {
      db.exec('BEGIN');
      try {
        const out = list.map((s) => s.exec());
        db.exec('COMMIT');
        return out;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

const b64u = (bytes: unknown) => Buffer.from(bytes as Uint8Array).toString('base64url');
let vapid: Pick<AppEnv, 'VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_JWK' | 'VAPID_SUBJECT'>;
let phoneKey: string;
beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  vapid = {
    VAPID_PUBLIC_KEY: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
    VAPID_SUBJECT: 'https://raft.example',
  };
  const phone = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  phoneKey = b64u(await crypto.subtle.exportKey('raw', phone.publicKey));
});

let phones = 0;
const phone = (over: object = {}) => ({
  endpoint: `https://web.push.apple.com/${++phones}`, keys: { p256dh: phoneKey, auth: b64u(new Uint8Array(16)) }, platform: 'ios', tz: 'Europe/Lisbon', ...over,
});

interface Party { token: string; member: { id: string; name: string } }

function server(o: { keys?: boolean; table?: boolean } = {}) {
  const db = new DatabaseSync(':memory:');
  for (const text of SQL) if (o.table !== false || !PUSH_TABLE.test(text)) db.exec(text);
  /** What the Raft's Durable Object was told. */
  const told: unknown[][] = [];
  const tell = (what: string) => async (...args: unknown[]) => void told.push([what, ...args]);
  const raft = {
    notifySpace: async () => undefined, dropDevice: tell('dropDevice'), destroy: tell('destroy'), pushChanged: tell('pushChanged'),
    pushLog: async (member: string) => JSON.stringify({ rows: [{ of: member }] }),
  };
  const env = {
    DB: d1(db), RAFT: { idFromName: (id: string) => id, get: () => raft }, DEV: '1',
    ALLOWED_ORIGINS: 'https://raft.example', APP_ORIGIN: 'https://raft.example', ...(o.keys === false ? {} : vapid),
  } as unknown as AppEnv;
  const call = async (method: string, path: string, token?: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(
      path,
      { method, headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) },
      env,
      { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext,
    );
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
  };
  return {
    db, told, call,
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

  it('a phone stays signed in when its subscription could not be dropped', async () => {
    const s = server();
    const { b } = await s.pair();
    await s.subscribe(b);
    s.db.exec("CREATE TRIGGER stuck BEFORE DELETE ON push_subscriptions BEGIN SELECT RAISE(ABORT, 'stuck'); END");
    expect((await s.call('DELETE', '/api/devices/current', b.token)).status).toBe(500);
    expect((await s.call('GET', '/api/me', b.token)).status).toBe(200); // so it can be tried again
  });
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
