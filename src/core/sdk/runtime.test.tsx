// @vitest-environment happy-dom
// The whole client — hooks, session, engine, socket handling — against a fake server behind fetch and WebSocket.
import { act, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClientMsg, DocsQuery, ServerMsg, WireOp } from './protocol';
import { FakeServer } from './testing/fake-server';

const ME = { id: 'me', name: 'Avery', color: '#112233', otter: { fur: '#8a5a3c', belly: '#f1dfc4' }, joinedAt: 1 };
const PARTNER = { ...ME, id: 'partner', name: 'Blake', joinedAt: 2 };
const SPACE = { id: 'raft', name: 'Test', createdAt: 1, members: [ME, PARTNER] };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

type Sdk = typeof import('./index');
let sdk: Sdk;
let server: FakeServer;
let sockets: FakeSocket[];
let requests: Array<{ method: string; path: string; body: any }>;
/** answers a request before the default does */
let intercept: (method: string, path: string, body: any) => Response | undefined;

const json = (body: unknown, status = 200, headers = {}) => Response.json(body, { status, headers });

class FakeSocket {
  readyState = 1;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor() {
    sockets.push(this);
    setTimeout(() => this.push({ t: 'ready', seq: server.seq, now: Date.now(), member: 'me', presence: [], resync: false }));
  }
  sent: ClientMsg[] = [];
  push(msg: ServerMsg) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  send(text: string) {
    if (text === 'ping') return;
    const msg = JSON.parse(text) as ClientMsg;
    this.sent.push(msg);
    if (msg.t === 'batch') setTimeout(() => this.push({ t: 'ack', id: msg.id, result: server.write(msg.id, msg.ops, 'me') }), 5);
  }
  close() {
    this.readyState = 3;
  }
}

const partnerWrites = (...ops: WireOp[]) => {
  const r = server.write(crypto.randomUUID(), ops, 'partner');
  if (r.ok) sockets.at(-1)!.push({ t: 'changes', seq: r.seq, docs: r.docs });
};
const put = (coll: string, id: string, data: any): WireOp => ({ op: 'set', coll, id, data });
const reads = () => requests.filter((r) => r.path.startsWith('/api/docs'));

beforeEach(async () => {
  server = new FakeServer();
  sockets = [];
  requests = [];
  intercept = () => undefined;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const method = init.method ?? 'GET';
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({ method, path, body });
    await tick(5);
    const special = intercept(method, path, body);
    if (special) return special;
    if (path === '/api/me') return json({ space: SPACE, me: ME, now: Date.now() });
    if (path === '/api/docs/query') return json({ pages: (body.q as DocsQuery[]).map((q) => server.page(q.coll, q.since)) });
    if (path.startsWith('/api/docs?')) {
      const params = new URLSearchParams(path.split('?')[1]);
      return json(server.page(params.get('coll')!, Number(params.get('since'))));
    }
    return json({ now: Date.now() });
  });
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('oh.token', 'token');
  vi.resetModules();
  sdk = await import('./index');
});
afterEach(async () => {
  await act(async () => {
    for (const un of unmount.splice(0)) un();
  });
  await sdk.session.signOut();
  vi.unstubAllGlobals();
});

const unmount: Array<() => void> = [];
async function render(node: React.ReactNode): Promise<void> {
  const root = createRoot(document.createElement('div'));
  unmount.push(() => root.unmount());
  await act(async () => root.render(node));
}
const settle = (ms = 60) => act(async () => void (await tick(ms)));
const online = async () => {
  for (let i = 0; i < 100 && !sdk.connection.get().online; i++) await tick(5);
  expect(sdk.connection.get().online).toBe(true);
};

describe('start-up', () => {
  it('asks for a hundred collections with one request, not a hundred', async () => {
    server.write('w', [put('c7', 'a', { n: 7 })], 'partner');
    const seen: Record<string, number> = {};
    function One({ coll }: { coll: string }) {
      seen[coll] = sdk.useCollection(coll).docs.length;
      return null;
    }
    await render(Array.from({ length: 122 }, (_, i) => <One key={i} coll={`c${i}`} />));
    for (let i = 0; i < 100 && !(seen['c7'] && !sdk.connection.get().syncing); i++) await settle(10);
    await settle();
    expect(seen['c7']).toBe(1);
    expect(reads().flatMap((r) => (r.body.q as DocsQuery[]).map((q) => q.coll)).sort()).toEqual(Array.from({ length: 122 }, (_, i) => `c${i}`).sort());
    expect(reads()).toHaveLength(1);
  });

  it('still works with a Worker that cannot read many collections at once', async () => {
    intercept = (_m, path) => (path === '/api/docs/query' ? json({ error: { code: 'not_found', message: '' } }, 404) : undefined);
    server.write('w', [put('c', 'a', 1), put('d', 'a', 2)], 'partner');
    expect((await Promise.all([sdk.db.fetch('c'), sdk.db.fetch('d')])).map((docs) => docs[0]!.data)).toEqual([1, 2]);
    await sdk.db.load('e');
    expect(reads().filter((r) => r.method === 'POST')).toHaveLength(1);
  });
});

describe('renders', () => {
  it('a write wakes only what shows the document', async () => {
    const renders = { list: 0, doc: 0, otherDoc: 0, otherList: 0, connection: 0, session: 0, memo: 0 };
    const Counted = ({ name, use }: { name: keyof typeof renders; use: () => unknown }) => {
      use();
      renders[name]++;
      return null;
    };
    server.write('w', [put('c', 'a', { n: 1 }), put('c', 'b', { n: 1 }), put('d', 'a', { n: 1 })], 'partner');
    await render(
      <>
        <Counted name="list" use={() => sdk.useCollection('c')} />
        <Counted name="doc" use={() => sdk.useDoc('c', 'a')} />
        <Counted name="otherDoc" use={() => sdk.useDoc('c', 'b')} />
        <Counted name="otherList" use={() => sdk.useCollection('d')} />
        <Counted name="connection" use={() => sdk.useConnection()} />
        <Counted name="session" use={() => sdk.useSession()} />
        <Counted
          name="memo"
          use={() => {
            const { data } = sdk.useDoc('c', 'a');
            useMemo(() => void computed++, [data]);
          }}
        />
      </>,
    );
    for (let i = 0; i < 100 && !(sdk.db.list('d').length && sdk.connection.get().online && !sdk.connection.get().syncing); i++) await settle(10);
    await settle();
    const count = async (run: () => unknown) => {
      Object.assign(renders, { list: 0, doc: 0, otherDoc: 0, otherList: 0, connection: 0, session: 0, memo: 0 });
      computed = 0;
      await act(async () => void (await run()));
      await settle();
      return { ...renders };
    };
    // mine: shown at once, then once more when it is confirmed. What is computed from the data runs once.
    expect(await count(() => sdk.db.set('c', 'a', { n: 2 }))).toEqual({ list: 2, doc: 2, otherDoc: 0, otherList: 0, connection: 0, session: 0, memo: 2 });
    expect(computed).toBe(1);
    // the partner's: once
    expect(await count(() => partnerWrites(put('c', 'a', { n: 3 })))).toEqual({ list: 1, doc: 1, otherDoc: 0, otherList: 0, connection: 0, session: 0, memo: 1 });
    // autosaves
    expect((await count(async () => { for (let n = 0; n < 5; n++) await sdk.db.set('c', 'a', { n }).then(() => tick(10)); })).connection).toBe(0);
    // reading the session again finds nothing new
    expect((await count(() => sockets.at(-1)!.push({ t: 'space' }))).session).toBe(0);
  });
  let computed = 0;

  it('presence: only what the partner does, not every sign of life', async () => {
    await online();
    const changed = vi.fn();
    const seen: Array<{ at: string | null }> = [];
    function Where() {
      seen.push(sdk.usePresence());
      changed();
      return null;
    }
    await render(<Where />);
    const say = (at: string, lastSeen: number) => act(async () => sockets.at(-1)!.push({ t: 'presence', presence: { member: 'partner', online: true, at, lastSeen, state: {} } }));
    changed.mockClear();
    await say('/f/us-chat', 1);
    await say('/f/us-chat', 2);
    expect(changed).toHaveBeenCalledTimes(1);
    await say('/', 3);
    expect(seen.at(-1)).toMatchObject({ at: '/' });
  });
});

describe('where I am', () => {
  const told = () => sockets.flatMap((s) => s.sent).flatMap((m) => (m.t === 'presence' ? [m.at] : []));

  it('a cold start says nothing about the place until the shell names it, and never a private address', async () => {
    history.replaceState(null, '', '/f/pet-calm/sweep');
    try {
      await online();
      await tick(1_100); // longer than the clock's own timer
      expect(told()).toEqual([null]);
      sdk.setPresenceArea(['/f/pet-'], 'cove');
      sdk.setPresenceRoute('/f/pet-calm/sweep');
      sdk.setPresenceRoute('/f/us-chat');
      sdk.setPresenceRoute(null);
      expect(told()).toEqual([null, 'cove', '/f/us-chat', null]);
    } finally {
      history.replaceState(null, '', '/');
    }
  });
});

describe('who ended the sign-in', () => {
  const again = async () => {
    vi.resetModules();
    sdk = await import('./index');
    return sdk.session.get();
  };

  it('my own sign-out is remembered until the next sign-in', async () => {
    await online();
    await sdk.session.signOut();
    expect(sdk.session.get()).toMatchObject({ status: 'signed-out', endedBy: 'me' });
    expect(await again()).toMatchObject({ status: 'signed-out', endedBy: 'me' });
    intercept = (_method, path) => (path === '/api/spaces/join' ? json({ token: 'new', space: SPACE, me: ME, now: Date.now() }) : undefined);
    await sdk.session.joinSpace('OTTER-SEA-42', ME);
    expect(sdk.session.get()).toMatchObject({ status: 'ready' });
    expect(sdk.session.get().endedBy).toBeUndefined();
    expect(localStorage.getItem('oh.ended')).toBeNull();
  });

  it('a device the server no longer knows says so', async () => {
    await online();
    intercept = (_method, path) => (path === '/api/me' ? json({ error: { code: 'unauthorized', message: 'no' } }, 401) : undefined);
    sockets.at(-1)!.push({ t: 'space' });
    for (let i = 0; i < 100 && sdk.session.get().status !== 'signed-out'; i++) await tick(5);
    expect(sdk.session.get()).toMatchObject({ status: 'signed-out', endedBy: 'server' });
    expect(await again()).toMatchObject({ status: 'signed-out', endedBy: 'server' });
  });
});

describe('db.update', () => {
  it('undefined changes nothing, with and without a document', async () => {
    await online();
    expect(await sdk.db.update('c', 'x', () => undefined)).toBeUndefined();
    await sdk.db.set('c', 'a', { n: 1 });
    await sdk.db.flush();
    const seq = server.seq;
    expect(await sdk.db.update('c', 'a', () => undefined)).toMatchObject({ data: { n: 1 }, rev: 1 });
    expect(server.seq).toBe(seq);
  });

  it('null deletes, and is fine without a document', async () => {
    await online();
    expect(await sdk.db.update('c', 'x', () => null)).toBeUndefined();
    expect(server.seq).toBe(0);
    await sdk.db.set('c', 'a', { n: 1 });
    expect(await sdk.db.update('c', 'a', () => null)).toBeUndefined();
    expect(server.docs.get('c/a')).toMatchObject({ deleted: true });
    expect(sdk.db.list('c')).toEqual([]);
  });

  it('runs again on the current version after a conflict', async () => {
    await online();
    await sdk.db.load('c');
    server.write('w', [put('c', 'a', { n: 10 })], 'partner'); // this phone has not heard of it yet
    const seen: unknown[] = [];
    const doc = await sdk.db.update<{ n: number }>('c', 'a', (cur) => {
      seen.push(cur);
      return { n: (cur?.n ?? 0) + 1 };
    });
    expect(seen).toEqual([undefined, { n: 10 }]);
    expect(doc).toMatchObject({ data: { n: 11 }, rev: 2, pending: false });
  });
});

describe('session', () => {
  it('repeats a join under the same attempt until it is answered', async () => {
    await sdk.session.signOut();
    let answer: () => Response = () => {
      throw new TypeError('network');
    };
    intercept = (_m, path) => (path === '/api/spaces/join' ? answer() : undefined);
    await expect(sdk.session.joinSpace('ABCD-2345', ME)).rejects.toBeInstanceOf(sdk.OfflineError);
    answer = () => json({ token: 't2', space: SPACE, me: ME }, 201);
    await sdk.session.joinSpace('abcd 2345', ME);
    await sdk.session.joinSpace('ABCD-2345', ME);
    const ids = requests.filter((r) => r.path === '/api/spaces/join').map((r) => r.body.attemptId as string);
    expect(ids[0]).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
    expect(sdk.session.get()).toMatchObject({ status: 'ready', me: { id: 'me' } });
  });

  it('passes on why a code failed and how long to wait', async () => {
    intercept = (_m, path) =>
      path === '/api/spaces/peek'
        ? json({ error: { code: 'bad_code', message: 'm', reason: 'expired' } }, 400)
        : path === '/api/recovery/redeem'
          ? json({ error: { code: 'rate_limited', message: 'm' } }, 429, { 'Retry-After': '42' })
          : undefined;
    await expect(sdk.session.peek('ABCD-2345')).rejects.toMatchObject({ code: 'bad_code', reason: 'expired', status: 400 });
    await expect(sdk.session.redeemRecoveryKey('0')).rejects.toMatchObject({ code: 'rate_limited', retryAfter: 42 });
  });
});

describe('the server clock', () => {
  const HOUR = 3_600_000;
  const realNow = Date.now.bind(Date);
  let shift = 0;
  beforeEach(() => {
    shift = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + shift);
    intercept = (_method, path) => (path === '/api/time' ? json({ now: realNow() }) : undefined);
  });
  afterEach(() => void vi.mocked(Date.now).mockRestore());
  const off = () => Math.abs(sdk.now() - realNow());
  const asked = () => requests.filter((r) => r.path === '/api/time').length;

  it('syncClock() takes the answer when the phone clock was set by hand, however slow it was', async () => {
    await online();
    await settle();
    shift = 3 * HOUR;
    expect(off()).toBeGreaterThan(2 * HOUR);
    const slow = globalThis.fetch;
    vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
      await tick(80);
      return slow(...args);
    });
    const time = await sdk.connection.syncClock();
    expect(Math.abs(time! - realNow())).toBeLessThan(150);
    expect(off()).toBeLessThan(150);
    // and back again: the old rule refused this one, because the last sample lay in the future
    shift = -HOUR;
    await sdk.connection.syncClock();
    expect(off()).toBeLessThan(150);
  });

  it('asks by itself when the app comes back to the foreground', async () => {
    await online();
    await settle();
    const before = asked();
    shift = -5 * HOUR;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(asked()).toBe(before + 1);
    expect(off()).toBeLessThan(150);
  });

  it('resolves null when the server cannot be reached', async () => {
    await online();
    await settle();
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('offline');
    });
    expect(await sdk.connection.syncClock()).toBeNull();
  });
});

describe('presence outside React', () => {
  it('has the values of usePresence() and tells its subscribers', async () => {
    await online();
    const heard = vi.fn();
    const stop = sdk.presence.subscribe(heard);
    sockets.at(-1)!.push({ t: 'presence', presence: { member: 'partner', online: true, at: '/f/pet-cove', lastSeen: 5, state: {} } });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(sdk.presence.get()).toMatchObject({ online: true, at: '/f/pet-cove' });
    stop();
    sockets.at(-1)!.push({ t: 'presence', presence: { member: 'partner', online: false, at: null, lastSeen: 6, state: {} } });
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('session answers that overtake each other', () => {
  const named = (raft: string) => json({ space: { ...SPACE, name: raft }, me: ME, now: Date.now() });

  it('drops an answer older than the newest one, and reads once more after an overlap', async () => {
    await online();
    await settle();
    const raftNow = () => sdk.session.get().space?.name;
    let serverName = 'Old';
    const waiting: Array<(res: Response) => void> = [];
    let hold = true;
    const answer = globalThis.fetch;
    vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
      if (path !== '/api/me' && path !== '/api/space') return answer(path, init);
      if (!hold) return Promise.resolve(named(serverName));
      return new Promise<Response>((resolve) => waiting.push(resolve));
    });
    sockets.at(-1)!.push({ t: 'space' }); // the first read, answered last
    const renamed = sdk.session.updateSpace({ name: 'New' });
    expect(waiting).toHaveLength(2);
    waiting[1](named('New'));
    expect((await renamed).name).toBe('New');
    expect(raftNow()).toBe('New');
    hold = false;
    serverName = 'Newest';
    waiting[0](named('Old'));
    await settle();
    expect(raftNow()).toBe('Newest'); // never 'Old', and not stuck at 'New'
  });

  it('asks once when nothing overlaps', async () => {
    await online();
    await settle();
    requests.length = 0;
    await sdk.session.updateMe({ name: 'Avery' });
    await settle();
    expect(requests.map((r) => `${r.method} ${r.path}`)).toEqual(['PATCH /api/me']);
  });
});
