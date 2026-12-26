// Integration tests against the local Worker (bash scripts/dev-up.sh). Every test uses its own fresh Raft.
import { afterEach, describe, expect, it } from 'vitest';
import type { BatchResult, ClientMsg, DocsAnswer, DocsPage, DocsQuery, ServerMsg, WireDoc, WireOp } from '../../src/core/sdk/protocol';

const API = process.env.OTTER_API_URL ?? 'http://127.0.0.1:8787';
const LOOK = { fur: '#8a5a3c', belly: '#f1dfc4' };
const PROFILE = { name: 'Robin', color: '#0f766e', otter: LOOK };
const uid = () => crypto.randomUUID().replaceAll('-', '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Reply<T> { status: number; body: T; headers: Headers }
interface CallOpts { token?: string; body?: unknown; raw?: BodyInit; headers?: Record<string, string> }
interface MemberInfo { id: string; name: string }
interface SessionBody { token: string; space: { id: string; name: string; members: MemberInfo[] }; me: MemberInfo }
type Problem = { error: { code: string; message: string; reason?: string } };

async function call<T = any>(method: string, path: string, opts: CallOpts = {}): Promise<Reply<T>> {
  const headers: Record<string, string> = { ...opts.headers };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { method, headers, body: opts.raw ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)) });
  const text = await res.text();
  let body: unknown = text;
  if (res.headers.get('content-type')?.includes('json')) body = JSON.parse(text);
  return { status: res.status, body: body as T, headers: res.headers };
}

interface Party { token: string; member: MemberInfo }
async function pair(): Promise<{ spaceId: string; a: Party; b: Party }> {
  const res = await call('POST', '/api/dev/pair', { body: {} });
  expect(res.status).toBe(201);
  return res.body;
}
async function solo(): Promise<{ spaceId: string; a: Party }> {
  return (await call('POST', '/api/dev/pair', { body: { solo: true } })).body;
}

const write = (who: Party, ...ops: WireOp[]) => call<BatchResult>('POST', '/api/docs/batch', { token: who.token, body: { id: uid(), ops } });
async function read(who: Party, coll = 'c', since = 0): Promise<DocsPage> {
  const res = await call<DocsPage>('GET', `/api/docs?coll=${coll}&since=${since}`, { token: who.token });
  expect(res.status).toBe(200);
  return res.body;
}
const set = (id: string, data: any, more: Partial<Extract<WireOp, { op: 'set' }>> = {}): WireOp => ({ op: 'set', coll: 'c', id, data, ...more });
const brief = (docs: WireDoc[]) => docs.map((d) => [d.id, d.locked ? 'LOCKED' : d.deleted ? 'GONE' : d.data]);

class Sock {
  frames: ServerMsg[] = [];
  closed = false;
  pongs = 0;
  private constructor(readonly ws: WebSocket) {
    ws.onmessage = (e) => {
      if (e.data === 'pong') this.pongs++;
      else this.frames.push(JSON.parse(String(e.data)) as ServerMsg);
    };
    ws.onclose = () => (this.closed = true);
    socks.push(this);
  }
  static async open(token: string, since?: number): Promise<Sock> {
    const s = new Sock(new WebSocket(`${API.replace('http', 'ws')}/api/ws?token=${token}${since === undefined ? '' : `&since=${since}`}`));
    await s.next('ready');
    return s;
  }
  static async refused(query: string): Promise<boolean> {
    const s = new Sock(new WebSocket(`${API.replace('http', 'ws')}/api/ws${query}`));
    for (let i = 0; i < 200 && !s.closed; i++) await sleep(25);
    return s.closed && s.frames.length === 0;
  }
  send(msg: ClientMsg | string) {
    this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  async next<K extends ServerMsg['t']>(t: K, test: (m: Extract<ServerMsg, { t: K }>) => boolean = () => true): Promise<Extract<ServerMsg, { t: K }>> {
    for (let i = 0; i < 400; i++) {
      const at = this.frames.findIndex((m) => m.t === t && test(m as Extract<ServerMsg, { t: K }>));
      if (at >= 0) return this.frames.splice(at, 1)[0] as Extract<ServerMsg, { t: K }>;
      await sleep(20);
    }
    throw new Error(`no "${t}" frame; have: ${JSON.stringify(this.frames).slice(0, 500)}`);
  }
  async batch(...ops: WireOp[]): Promise<BatchResult> {
    const id = uid();
    this.send({ t: 'batch', id, ops });
    return (await this.next('ack', (m) => m.id === id)).result;
  }
}
const socks: Sock[] = [];
afterEach(() => {
  for (const s of socks.splice(0)) s.ws.close();
});

describe('auth and pairing', () => {
  it('refuses every protected route without a valid token', async () => {
    const routes: Array<[string, string]> = [
      ['GET', '/api/me'], ['PATCH', '/api/me'], ['PATCH', '/api/space'], ['DELETE', '/api/space'], ['POST', '/api/invite'],
      ['POST', '/api/devices/link'], ['DELETE', '/api/devices/current'], ['GET', '/api/docs?coll=c'], ['POST', '/api/docs/batch'],
      ['GET', '/api/export'], ['PUT', `/api/blobs/${'a'.repeat(32)}`], ['DELETE', `/api/blobs/${'a'.repeat(32)}`],
      ['PUT', '/api/push/sub'], ['DELETE', '/api/push/sub'], ['GET', '/api/push/debug'],
    ];
    for (const [method, path] of routes) {
      for (const token of [undefined, 'nonsense', `ohd_${'A'.repeat(43)}`]) {
        const res = await call<Problem>(method, path, { token });
        expect([method, path, res.status, res.body.error.code]).toEqual([method, path, 401, 'unauthorized']);
      }
    }
    // the query token is for the socket only
    const { a } = await pair();
    expect((await call('GET', `/api/me?token=${a.token}`)).status).toBe(401);
    expect(await Sock.refused('')).toBe(true);
    expect(await Sock.refused(`?token=ohd_${'A'.repeat(43)}`)).toBe(true);
  });

  it('create → invite → join; the code works once and a Raft never has three members', async () => {
    const made = await call<SessionBody>('POST', '/api/spaces', { body: { me: PROFILE, name: 'Tide' } });
    expect(made.status).toBe(201);
    expect(made.body.space).toMatchObject({ name: 'Tide', members: [{ name: 'Robin' }] });
    const token = made.body.token;
    const old = (await call<{ code: string }>('POST', '/api/invite', { token })).body.code;
    const { code } = (await call<{ code: string }>('POST', '/api/invite', { token })).body;
    expect((await call<Problem>('POST', '/api/spaces/join', { body: { code: old, me: PROFILE } })).body.error.code).toBe('bad_code');

    const live = await Sock.open(token);
    // two phones race with the same code: exactly one gets in
    const tries = await Promise.all([1, 2].map(() => call<SessionBody>('POST', '/api/spaces/join', { body: { code: code.toLowerCase(), me: { ...PROFILE, name: 'Kit' } } })));
    expect(tries.map((r) => r.status).sort()).toEqual([201, 409]);
    await live.next('space');
    const me = await call<SessionBody>('GET', '/api/me', { token });
    expect(me.body.space.members.map((m) => m.name)).toEqual(['Robin', 'Kit']);
    expect((await call<Problem>('POST', '/api/invite', { token })).body.error.code).toBe('raft_full');
  });

  it('shows whose Raft a code belongs to, without using it up', async () => {
    const { a } = await solo();
    const { code, expiresAt } = (await call<{ code: string; expiresAt: number }>('POST', '/api/invite', { token: a.token })).body;
    const peek = () => call('POST', '/api/spaces/peek', { body: { code } });
    expect((await peek()).body).toEqual({ raftName: 'Test Raft', inviter: { name: 'Avery', color: '#0f766e', otter: expect.any(Object) }, expiresAt });
    expect((await call('POST', '/api/spaces/join', { body: { code, me: PROFILE } })).status).toBe(201);
    expect((await peek()).body.error.code).toBe('raft_full');
    expect((await call('POST', '/api/spaces/peek', { body: { code: 'ABCD-EFGH' } })).body.error).toMatchObject({ code: 'bad_code', reason: 'unknown' });
    // looking and joining are the same guess: they share one limit
    const headers = { 'x-oh-test-client': uid() };
    for (let i = 0; i < 10; i++) await call('POST', '/api/spaces/peek', { headers, body: { code: 'ABCD-EFGH' } });
    expect((await call('POST', '/api/spaces/join', { headers, body: { code, me: PROFILE } })).status).toBe(429);
  });

  it('a join repeated after a lost answer gets the same seat', async () => {
    const { a } = await solo();
    const { code } = (await call<{ code: string }>('POST', '/api/invite', { token: a.token })).body;
    const attemptId = uid();
    const join = (id?: string) => call<SessionBody & Problem>('POST', '/api/spaces/join', { body: { code, me: PROFILE, attemptId: id } });
    // even when both tries are on their way at once
    const [one, two] = await Promise.all([join(attemptId), join(attemptId)]);
    const three = await join(attemptId);
    expect([one.status, two.status, three.status]).toEqual([201, 201, 201]);
    expect(new Set([one, two, three].map((r) => r.body.me.id)).size).toBe(1);
    expect(three.body.space.members).toHaveLength(2);
    expect((await call('GET', '/api/me', { token: three.body.token })).status).toBe(200);
    expect((await join(uid())).body.error.code).toBe('raft_full'); // the code alone is not enough
    expect((await join()).body.error.code).toBe('raft_full');
    expect((await join('short')).body.error.code).toBe('invalid');
  });

  it('a Raft key signs in the member who set it, until it is replaced', async () => {
    const { a, b } = await pair();
    const [first, second] = [uid() + uid(), uid() + uid()];
    const put = (keyHash: unknown, token = a.token) => call('PUT', '/api/recovery/key', { token, body: { keyHash } });
    const redeem = (keyHash: unknown) => call('POST', '/api/recovery/redeem', { body: { keyHash } });
    expect((await call('PUT', '/api/recovery/key', { body: { keyHash: first } })).status).toBe(401);
    expect((await put('six plain words')).status).toBe(400);
    expect((await put(first)).body).toMatchObject({ recoveryKey: true, me: { id: a.member.id } });
    expect((await call('GET', '/api/me', { token: b.token })).body.recoveryKey).toBe(false);
    const back = await redeem(first);
    expect(back).toMatchObject({ status: 201, body: { me: { id: a.member.id } } });
    expect((await call('GET', '/api/me', { token: back.body.token })).status).toBe(200);
    await put(second);
    for (const wrong of [first, uid() + uid(), 'nonsense', null]) {
      expect(await redeem(wrong)).toMatchObject({ status: 400, body: { error: { code: 'bad_code', reason: 'unknown' } } });
    }
    expect((await redeem(second)).status).toBe(201);
    expect((await put(null)).body.recoveryKey).toBe(false);
    expect((await redeem(second)).status).toBe(400);
    const headers = { 'x-oh-test-client': uid() };
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await call('POST', '/api/recovery/redeem', { headers, body: { keyHash: first } })).status);
    expect(statuses.at(-1)).toBe(429);
  });

  it('signs out the least recently used device beyond twelve, open sockets included', async () => {
    const { a } = await pair();
    const sock = await Sock.open(a.token);
    for (let i = 0; i < 12; i++) {
      const { code } = (await call<{ code: string }>('POST', '/api/devices/link', { token: a.token })).body;
      expect((await call('POST', '/api/devices/claim', { body: { code } })).status).toBe(201);
    }
    await sock.next('gone');
    expect((await call('GET', '/api/me', { token: a.token })).status).toBe(401);
  });

  it('links a second device and signs it out again', async () => {
    const { a } = await pair();
    const { code } = (await call<{ code: string }>('POST', '/api/devices/link', { token: a.token })).body;
    // an invite is not a link and the other way round
    expect((await call('POST', '/api/spaces/join', { body: { code, me: PROFILE } })).status).toBe(400);
    const claimed = await call<SessionBody>('POST', '/api/devices/claim', { body: { code } });
    expect(claimed.body.me.id).toBe(a.member.id);
    expect((await call('POST', '/api/devices/claim', { body: { code } })).status).toBe(400);
    const sock = await Sock.open(claimed.body.token);
    expect((await call('DELETE', '/api/devices/current', { token: claimed.body.token })).status).toBe(200);
    await sock.next('gone');
    expect((await call('GET', '/api/me', { token: claimed.body.token })).status).toBe(401);
    expect((await call('GET', '/api/me', { token: a.token })).status).toBe(200);
  });

  it('limits guesses', async () => {
    const headers = { 'x-oh-test-client': uid() };
    const statuses: number[] = [];
    let last: Reply<unknown> | undefined;
    for (let i = 0; i < 12; i++) {
      last = await call('POST', '/api/devices/claim', { headers, body: { code: 'ABCD-EFGH' } });
      statuses.push(last.status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(400));
    expect(statuses.slice(10)).toEqual([429, 429]);
    expect(Number(last!.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('validates profiles and applies changes', async () => {
    const { a, b } = await pair();
    expect((await call('PATCH', '/api/me', { token: a.token, body: { color: 'red' } })).status).toBe(400);
    expect((await call('PATCH', '/api/me', { token: a.token, body: { name: '' } })).status).toBe(400);
    expect((await call('POST', '/api/spaces', { body: { me: { name: 'x' } } })).status).toBe(400);
    expect((await call('POST', '/api/spaces', { raw: '{oops', headers: { 'Content-Type': 'application/json' } })).status).toBe(400);
    const sock = await Sock.open(b.token);
    await call('PATCH', '/api/me', { token: a.token, body: { name: 'Nori' } });
    await sock.next('space');
    const seen = await call<SessionBody>('GET', '/api/me', { token: b.token });
    expect(seen.body.space.members.map((m) => m.name)).toContain('Nori');
    expect(seen.body.me.name).toBe(b.member.name);
  });

  it('CORS: ours are let in, others cannot write or open sockets', async () => {
    const { a } = await pair();
    const evil = await call('POST', '/api/docs/batch', { token: a.token, headers: { Origin: 'https://evil.example' }, body: { id: 'x', ops: [set('a', 1)] } });
    expect(evil.status).toBe(403);
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
    const refused = await call('GET', '/api/me', { headers: { Origin: 'https://otter-half.netlify.app' } });
    expect(refused.status).toBe(401); // errors carry CORS headers too, or the app could not read them
    expect(refused.headers.get('access-control-allow-origin')).toBe('https://otter-half.netlify.app');
    const preflight = await call('OPTIONS', '/api/me', { headers: { Origin: 'https://pr-1--otter-half.netlify.app', 'Access-Control-Request-Method': 'PATCH' } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('Authorization');
  });
});

describe('documents', () => {
  it('set, merge, inc, del with revisions', async () => {
    const { a, b } = await pair();
    await write(a, set('x', { n: 1, k: { p: 1, q: 2 } }));
    await write(b, { op: 'merge', coll: 'c', id: 'x', patch: { k: { q: null }, z: [1] } });
    await write(a, { op: 'inc', coll: 'c', id: 'x', field: 'k.p', by: 4 });
    const page = await read(b);
    expect(page.docs[0]).toMatchObject({ data: { n: 1, k: { p: 5 }, z: [1] }, rev: 3, createdBy: a.member.id, updatedBy: a.member.id });
    await write(b, { op: 'del', coll: 'c', id: 'x' });
    expect((await read(a)).docs).toEqual([]);
    expect(brief((await read(a, 'c', page.seq)).docs)).toEqual([['x', 'GONE']]);
    await write(a, set('x', 1));
    expect((await read(a)).docs[0]!.rev).toBe(5); // keeps counting over a delete
  });

  it('compare-and-set lets exactly one of two racing writes through', async () => {
    const { a, b } = await pair();
    expect((await write(a, set('m', 0, { ifRev: 0 }))).status).toBe(200);
    const race = await Promise.all([write(a, set('m', 'a', { ifRev: 1 })), write(b, set('m', 'b', { ifRev: 1 }))]);
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    const lost = race.find((r) => r.status === 409)!.body;
    expect(lost).toMatchObject({ ok: false, error: { code: 'conflict' }, docs: [{ id: 'm', rev: 2 }] });
    expect((await write(b, set('m', 1, { ifRev: 0 }))).status).toBe(409);
  });

  it('counts every concurrent increment from both members', async () => {
    const { a, b } = await pair();
    const one: WireOp = { op: 'inc', coll: 'c', id: 'n', field: 'v', by: 1 };
    await Promise.all(Array.from({ length: 30 }, (_, i) => write(i % 2 ? a : b, one)));
    expect((await read(a)).docs[0]!.data).toEqual({ v: 30 });
  });

  it('batches are all or nothing and idempotent', async () => {
    const { a } = await pair();
    const failed = await write(a, set('x', 1), set('y', 1, { ifRev: 7 }));
    expect(failed.body).toMatchObject({ ok: false, error: { code: 'conflict', index: 1 } });
    expect((await read(a)).docs).toEqual([]);
    const body = { id: uid(), ops: [{ op: 'inc', coll: 'c', id: 'n', field: 'v', by: 1 }] };
    for (let i = 0; i < 3; i++) expect((await call('POST', '/api/docs/batch', { token: a.token, body })).status).toBe(200);
    expect((await read(a)).docs[0]!.data).toEqual({ v: 1 });
  });

  it('enforces the limits', async () => {
    const { a } = await pair();
    const refuse = async (status: number, ...ops: WireOp[]) => expect((await write(a, ...ops)).status).toBe(status);
    await refuse(413, set('x', 'x'.repeat(65 * 1024)));
    await refuse(400, set('a b', 1));
    await refuse(400, set('x'.repeat(81), 1));
    await refuse(413, ...Array.from({ length: 101 }, (_, i) => set(`d${i}`, 1)));
    await refuse(400);
    await write(a, set('half', { a: 'x'.repeat(40_000) }));
    await refuse(413, { op: 'merge', coll: 'c', id: 'half', patch: { b: 'x'.repeat(40_000) } });
    expect((await call('GET', '/api/docs?coll=a%20b', { token: a.token })).status).toBe(400);
    expect((await call('GET', '/api/docs?coll=c&since=-1', { token: a.token })).status).toBe(400);
    expect((await call('POST', '/api/docs/batch', { token: a.token, raw: 'x'.repeat(1024 * 1024 + 1) })).status).toBe(413);
  });

  it('pages through large collections', async () => {
    const { a } = await pair();
    for (let b = 0; b < 6; b++) await write(a, ...Array.from({ length: 100 }, (_, i) => set(`d${b}-${i}`, i)));
    const ids = new Set<string>();
    let since = 0;
    let pages = 0;
    for (;;) {
      const { body } = await call<DocsPage>('GET', `/api/docs?coll=c&since=${since}${pages ? '&cont=1' : ''}`, { token: a.token });
      for (const d of body.docs) ids.add(d.id);
      since = body.seq;
      pages++;
      if (!body.more) break;
    }
    expect(pages).toBe(2);
    expect(ids.size).toBe(600);
  });

  it('answers many collections at once, each as if asked alone, within one page limit', async () => {
    const { a, b } = await pair();
    const query = (who: Party, q: unknown) => call<DocsAnswer & Problem>('POST', '/api/docs/query', { token: who.token, body: { q } });
    await write(a, set('x', 1, { coll: 'q1' }), set('mine', 2, { coll: 'q2', private: true }), set('s', 3, { coll: 'q3', sealed: 'k' }));
    const q: DocsQuery[] = ['q1', 'q2', 'q3', 'q4'].map((coll) => ({ coll, since: 0 }));
    for (const who of [a, b]) {
      expect((await query(who, q)).body.pages).toEqual(await Promise.all(q.map(({ coll }) => read(who, coll))));
    }
    // 700 documents do not fit into one answer: the second collection is cut short, the third is left out
    for (let i = 0; i < 7; i++) {
      await write(a, ...Array.from({ length: 100 }, (_, n) => set(`d${i}-${n}`, n, { coll: i < 3 ? 'big1' : 'big2' })));
    }
    const first = (await query(a, [{ coll: 'big1', since: 0 }, { coll: 'big2', since: 0 }, { coll: 'q1', since: 0 }])).body.pages;
    expect(first.map((p) => [p.docs.length, p.more])).toEqual([[300, false], [200, true]]);
    const rest = (await query(a, [{ coll: 'big2', since: first[1]!.seq, cont: true }, { coll: 'q1', since: 0 }])).body.pages;
    expect(rest.map((p) => [p.docs.length, p.more])).toEqual([[200, false], [1, false]]);

    for (const bad of [undefined, [], [{}], [{ coll: 'a b', since: 0 }], [{ coll: 'a', since: -1 }], [{ coll: 'a', since: '0' }], ['a']]) {
      expect((await query(a, bad)).status).toBe(400);
    }
    expect((await query(a, Array(201).fill({ coll: 'a', since: 0 }))).status).toBe(413);
    expect((await query({ ...a, token: 'x' }, q)).status).toBe(401);
  });
});

describe('private and sealed', () => {
  it('private documents are invisible to the partner everywhere, until revealed', async () => {
    const { a, b } = await pair();
    const sock = await Sock.open(b.token);
    await write(a, set('p', 'secret', { private: true }));
    await write(a, set('p', 'secret 2'));
    await write(a, set('open', 1));
    const seen = await sock.next('changes');
    expect(brief(seen.docs)).toEqual([['open', 1]]);
    expect(brief((await read(b)).docs)).toEqual([['open', 1]]);
    expect(brief((await read(a)).docs)).toEqual([['p', 'secret 2'], ['open', 1]]);
    const dump = JSON.stringify((await call('GET', '/api/export', { token: b.token })).body);
    expect(dump).not.toContain('secret');
    for (const op of [set('p', 'mine now'), { op: 'del', coll: 'c', id: 'p' }, { op: 'reveal', coll: 'c', id: 'p' }] as WireOp[]) {
      const res = await write(b, op);
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).not.toContain('secret');
    }
    expect(JSON.stringify(sock.frames)).not.toContain('secret');
    await write(a, { op: 'reveal', coll: 'c', id: 'p' });
    expect(brief((await sock.next('changes')).docs)).toEqual([['p', 'secret 2']]);
  });

  it('a shared document re-created as private disappears from the partner', async () => {
    const { a, b } = await pair();
    await write(a, set('p', 'shared'));
    const { seq } = await read(b);
    await write(a, { op: 'del', coll: 'c', id: 'p' });
    await write(a, set('p', 'hidden', { private: true }));
    expect(brief((await read(b, 'c', seq)).docs)).toEqual([['p', 'GONE']]);
    expect(brief((await read(a)).docs)).toEqual([['p', 'hidden']]);
    // …while an id that was always private leaves no trace at all
    await write(a, set('q', 1, { private: true }));
    await write(a, { op: 'del', coll: 'c', id: 'q' });
    await write(a, set('q', 2, { private: true }));
    expect(brief((await read(b, 'c', seq)).docs)).toEqual([['p', 'GONE']]);
  });

  it('sealed: a locked stub, then both open at once', async () => {
    const { a, b } = await pair();
    const [sa, sb] = [await Sock.open(a.token), await Sock.open(b.token)];
    await write(a, set('r.a', 'tea', { sealed: 'r' }));
    const stub = (await sb.next('changes')).docs[0]!;
    expect(stub).toMatchObject({ id: 'r.a', data: null, locked: true, private: true, createdBy: a.member.id });
    expect((await write(b, set('r.a', 'x'))).status).toBe(403);
    await write(b, set('other', 'x', { sealed: 'another-round' }));
    expect(brief((await read(b)).docs)).toEqual([['r.a', 'LOCKED'], ['other', 'x']]);
    await write(b, set('r.b', 'coffee', { sealed: 'r' }));
    // (sockets also hear their own member's REST writes: wait for the frame with the second answer)
    const opened = await sa.next('changes', (m) => m.docs.some((d) => d.id === 'r.b'));
    expect(brief(opened.docs).sort()).toEqual([['r.a', 'tea'], ['r.b', 'coffee']]);
    expect(brief((await read(b)).docs)).toEqual(expect.arrayContaining([['other', 'x'], ['r.a', 'tea'], ['r.b', 'coffee']]));
    expect(brief((await read(a)).docs)).toContainEqual(['other', 'LOCKED']);
  });

  it('sealed: a partner who already revealed theirs has answered', async () => {
    const { a, b } = await pair();
    await write(a, set('r.a', 'tea', { sealed: 'r' }));
    await write(a, { op: 'reveal', coll: 'c', id: 'r.a' });
    expect(brief((await read(b)).docs)).toEqual([['r.a', 'tea']]);
    await write(b, set('r.b', 'coffee', { sealed: 'r' }));
    expect(brief((await read(a)).docs)).toContainEqual(['r.b', 'coffee']);
  });
});

describe('isolation between Rafts', () => {
  it('no route reaches another Raft', async () => {
    const [one, two] = [await pair(), await pair()];
    await write(one.a, set('x', 'theirs'));
    expect((await read(two.a)).docs).toEqual([]);
    const eve = await Sock.open(two.a.token);
    const ann = await Sock.open(one.a.token);
    ann.send({ t: 'msg', ch: 'c', d: 'hi' });
    await ann.batch(set('y', 1));
    await sleep(200);
    expect(eve.frames).toEqual([]);
    expect((await call('DELETE', `/api/space?confirm=${one.spaceId}`, { token: two.a.token })).status).toBe(400);
    expect((await call('GET', '/api/me', { token: one.a.token })).status).toBe(200);
  });
});

describe('realtime', () => {
  it('broadcasts writes, acks the sender, resumes from a cursor', async () => {
    const { a, b } = await pair();
    const [sa, sb] = [await Sock.open(a.token), await Sock.open(b.token)];
    const ok = await sa.batch(set('x', 1));
    expect(ok).toMatchObject({ ok: true, docs: [{ id: 'x', rev: 1 }] });
    const change = await sb.next('changes');
    expect(change.seq).toBe(1);
    expect(sa.frames.filter((f) => f.t === 'changes')).toEqual([]);
    expect(await sa.batch(set('x', 2, { ifRev: 9 }))).toMatchObject({ ok: false, error: { code: 'conflict' } });

    sb.ws.close();
    await sa.batch({ op: 'del', coll: 'c', id: 'x' });
    await sa.batch(set('y', 2));
    const again = await Sock.open(b.token, change.seq);
    expect(brief((await again.next('changes')).docs)).toEqual([['x', 'GONE'], ['y', 2]]);
  });

  it('asks for a resync when the gap is too large', async () => {
    const { a, b } = await pair();
    await write(a, set('first', 1));
    const big = 'x'.repeat(60_000);
    for (let i = 0; i < 6; i++) await write(a, ...Array.from({ length: 12 }, (_, k) => set(`b${i}-${k}`, big)));
    const ws = new WebSocket(`${API.replace('http', 'ws')}/api/ws?token=${b.token}&since=1`);
    const ready = await new Promise<ServerMsg>((r) => (ws.onmessage = (e) => r(JSON.parse(String(e.data)) as ServerMsg)));
    ws.close();
    expect(ready).toMatchObject({ t: 'ready', resync: true });
  });

  it('presence: route, state, leaving', async () => {
    const { a, b } = await pair();
    const sa = await Sock.open(a.token);
    const sb = await Sock.open(b.token);
    await sa.next('presence', (m) => m.presence.online && m.presence.member === b.member.id);
    sb.send({ t: 'presence', at: '/f/us-chat', state: { typing: true } });
    expect((await sa.next('presence', (m) => m.presence.at === '/f/us-chat')).presence.state).toEqual({ typing: true });
    sb.send({ t: 'presence', state: { blob: 'x'.repeat(2000) } });
    expect((await sb.next('error')).error.code).toBe('too_large');
    sb.ws.close();
    const gone = (await sa.next('presence', (m) => !m.presence.online)).presence;
    expect(gone).toMatchObject({ member: b.member.id, at: null, state: {} });
    expect(gone.lastSeen).toBeGreaterThan(0);
  });

  it('relays channel messages to the partner only, ≤ 16 KB', async () => {
    const { a, b } = await pair();
    const [sa, sb] = [await Sock.open(a.token), await Sock.open(b.token)];
    for (let i = 0; i < 20; i++) sa.send({ t: 'msg', ch: 'game.live', d: { i } });
    for (let i = 0; i < 20; i++) expect(await sb.next('msg')).toEqual({ t: 'msg', ch: 'game.live', from: a.member.id, d: { i } });
    sa.send({ t: 'msg', ch: 'game.live', d: 'x'.repeat(17_000) });
    expect((await sa.next('error')).error.code).toBe('too_large');
    expect(sa.frames.filter((f) => f.t === 'msg')).toEqual([]);
    expect(sb.frames.filter((f) => f.t === 'msg')).toEqual([]);
  });

  it('who is looking at the app stays with the server', async () => {
    const { a, b } = await pair();
    const [sa, sb] = [await Sock.open(a.token), await Sock.open(b.token)];
    await sa.next('presence', (m) => m.presence.online);
    sb.send({ t: 'fg', on: true });
    sb.send({ t: 'fg', on: false });
    sb.send({ t: 'presence', at: '/later' });
    expect((await sa.next('presence', (m) => m.presence.at === '/later')).presence.state).toEqual({});
    expect([...sa.frames, ...sb.frames].filter((f) => f.t !== 'presence')).toEqual([]); // no error, and no word to the partner
  });

  it('answers pings and survives nonsense', async () => {
    const { a } = await pair();
    const s = await Sock.open(a.token);
    for (const junk of ['{', '[]', 'null', '{"t":"nope"}', '{"t":"batch","id":"a b","ops":[]}', '{"t":"msg","ch":"a b","d":1}']) {
      s.send(junk);
      await s.next('error');
    }
    expect(await s.batch({ op: 'drop' } as unknown as WireOp)).toMatchObject({ ok: false, error: { code: 'invalid' } });
    s.send('ping');
    for (let i = 0; i < 100 && !s.pongs; i++) await sleep(20);
    expect(s.pongs).toBe(1);
    expect(await s.batch(set('fine', 1))).toMatchObject({ ok: true });
  });
});

describe('images', () => {
  const png = (size: number) => {
    const data = new Uint8Array(size);
    data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return data;
  };
  it('round trip, write-once, scoped deletes', async () => {
    const [{ a, b }, other] = [await pair(), await pair()];
    const id = uid();
    const image = png(1_400_000);
    image[999_999] = 7;
    expect((await call('PUT', `/api/blobs/${id}`, { token: a.token, raw: image, headers: { 'Content-Type': 'text/html' } })).status).toBe(201);
    const res = await fetch(`${API}/api/blobs/${id}`);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const back = new Uint8Array(await res.arrayBuffer());
    expect([back.length, back[999_999]]).toEqual([1_400_000, 7]);
    expect((await call('PUT', `/api/blobs/${id}`, { token: other.a.token, raw: png(50) })).status).toBe(409);
    await call('DELETE', `/api/blobs/${id}`, { token: other.a.token });
    expect((await fetch(`${API}/api/blobs/${id}`, { method: 'HEAD' })).status).toBe(200);
    // the partner's export must not hand out ids of images that may belong to private documents
    expect(JSON.stringify((await call('GET', '/api/export', { token: b.token })).body)).not.toContain(id);
    expect((await call('GET', '/api/export', { token: a.token })).body.blobs).toMatchObject([{ id, type: 'image/png', size: 1_400_000 }]);
    await call('DELETE', `/api/blobs/${id}`, { token: b.token });
    expect((await call('GET', `/api/blobs/${id}`)).status).toBe(404);
  });
  it('refuses what is not a small image', async () => {
    const { a } = await pair();
    const put = (raw: BodyInit, id = uid()) => call('PUT', `/api/blobs/${id}`, { token: a.token, raw, headers: { 'Content-Type': 'image/png' } });
    expect((await put('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')).status).toBe(400);
    expect((await put(new Uint8Array(0))).status).toBe(400);
    expect((await put(png(1_500_001))).status).toBe(413);
    expect((await put(png(50), 'short')).status).toBe(400);
  });
});

describe('push', () => {
  it('a Worker without keys says so and keeps nothing', async () => {
    const { b } = await pair();
    const refusal = { status: 503, body: { error: { code: 'push-not-configured' } } };
    expect(await call('GET', '/api/push/key')).toMatchObject(refusal);
    expect(await call('PUT', '/api/push/sub', { token: b.token, body: {} })).toMatchObject(refusal);
    expect((await call('DELETE', '/api/push/sub', { token: b.token })).status).toBe(204);
    expect((await call('GET', '/api/push/debug', { token: b.token })).body).toEqual({ rows: [] });
  });
});

describe('leaving', () => {
  it('export has everything I can see; delete erases the Raft for both', async () => {
    const { spaceId, a, b } = await pair();
    await write(a, set('x', 1), set('mine', 2, { private: true }));
    const dump = (await call('GET', '/api/export', { token: a.token })).body;
    expect(dump).toMatchObject({ format: 'otter-half-export', version: 1, me: a.member.id, space: { id: spaceId } });
    expect(brief(dump.docs)).toEqual([['mine', 2], ['x', 1]]);
    const id = uid();
    await call('PUT', `/api/blobs/${id}`, { token: a.token, raw: Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]) });
    expect((await call('DELETE', '/api/space', { token: a.token })).status).toBe(400);
    const sock = await Sock.open(b.token);
    expect((await call('DELETE', `/api/space?confirm=${spaceId}`, { token: a.token })).status).toBe(200);
    await sock.next('gone');
    for (const who of [a, b]) expect((await call('GET', '/api/me', { token: who.token })).status).toBe(401);
    expect((await call('GET', `/api/blobs/${id}`)).status).toBe(404);
  });
  it('a solo Raft can invite', async () => {
    const { a } = await solo();
    expect((await call<{ code: string }>('POST', '/api/invite', { token: a.token })).body.code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});
