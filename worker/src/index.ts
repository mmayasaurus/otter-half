// Otter Half API — the one generic Worker behind the app. No per-feature code lives here, with one exception: web push
// (./push.ts), which has to decide on the server.
//
//   D1 (binding DB)            directory: spaces, members, hashed device tokens, pairing codes, image blobs,
//                              rate limits
//   Durable Object (RAFT)      one RaftRoom per Raft: documents, realtime fan-out, presence, channels
//
// Security model, in one place:
//   * A device proves who it is with a random 256-bit device token (Authorization: Bearer …; ?token= for the
//     WebSocket upgrade only). Only its SHA-256 is stored.
//   * The token resolves to exactly one (member, space). Every protected handler starts with `auth(c)` and
//     only ever touches that space — there are no space or member ids in request paths to tamper with.
//   * Blob ids are 32 random characters (≈190 bits) and act as read capabilities, because <img> cannot send
//     an Authorization header. Writing and deleting a blob needs the token and the blob must belong to the
//     caller's space.
//   * All SQL uses bound parameters.

import { Hono, type Context } from 'hono';
import { LIMITS, OpError, isValidBlobId, isValidName, validateQueries, type ErrorCode } from '../../src/core/sdk/protocol';
import type { Json } from '../../src/core/sdk/types';
import type { AppEnv } from './env';
import { dropPush, mountPush } from './push';
import {
  cleanColor, cleanMember, cleanName, cleanOtter, cleanSpaceName, formatCode, isAllowedOrigin, isDeviceToken,
  newDeviceToken, normalizeCode, randomCode, randomId, rateSubject, sha256Hex, sniffImage, type MemberInput,
} from './util';

export { RaftRoom } from './raft';

type Ctx = Context<{ Bindings: AppEnv }>;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const INVITE_TTL = 7 * DAY; // often sent in the evening and read at the weekend
const CODE_MEMORY = 30 * DAY; // how long an expired code is still recognised as expired
const LINK_TTL = 10 * MINUTE;
const MAX_DEVICES_PER_MEMBER = 12;
const BLOB_QUOTA_BYTES = 300 * 1024 * 1024; // per Raft
const JSON_BODY_BYTES = 16 * 1024; // directory endpoints take small bodies
const QUERY_BODY_BYTES = 32 * 1024; // LIMITS.queries collection names and cursors

const STATUS: Record<ErrorCode, number> = {
  invalid: 400,
  bad_code: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  raft_full: 409,
  too_large: 413,
  rate_limited: 429,
  internal: 500,
};

class HttpError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly headers: Record<string, string> = {},
    /** finer than `code`, for callers that can say something more helpful */
    readonly reason?: string,
  ) {
    super(message);
  }
}

function fail(code: ErrorCode, message: string, headers?: Record<string, string>, reason?: string): never {
  throw new HttpError(code, message, headers, reason);
}

/** JSON response. (Plain Response.json: the payloads are already wire types, no framework inference needed.) */
function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

/** A response whose body is already JSON text (results from the Durable Object). */
function jsonText(text: string, status = 200): Response {
  return new Response(text, { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

function errorResponse(code: ErrorCode, message: string, headers: Record<string, string> = {}, reason?: string): Response {
  return Response.json({ error: reason ? { code, message, reason } : { code, message } }, { status: STATUS[code], headers });
}

// ---------------------------------------------------------------------------------------------------------
// Request helpers
// ---------------------------------------------------------------------------------------------------------

/** Reads at most `max` bytes of the body; larger bodies are refused without buffering them. */
async function readBody(request: Request, max: number): Promise<Uint8Array> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > max) fail('too_large', 'The request body is too large');
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      fail('too_large', 'The request body is too large');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function readJson(c: Ctx, max = JSON_BODY_BYTES): Promise<Record<string, unknown>> {
  const bytes = await readBody(c.req.raw, max);
  if (bytes.byteLength === 0) return {};
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail('invalid', 'The request body must be JSON');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail('invalid', 'The request body must be a JSON object');
  return value as Record<string, unknown>;
}

function isDev(c: Ctx): boolean {
  return c.env.DEV === '1';
}

/** Who is asking, for rate limits. Dev builds may name a test client so test suites do not share buckets. */
function clientKey(c: Ctx): string {
  if (isDev(c)) {
    const test = c.req.header('x-oh-test-client');
    if (test && /^[A-Za-z0-9._-]{1,64}$/.test(test)) return `test:${test}`;
  }
  return rateSubject(c.req.header('cf-connecting-ip'));
}

/** Fixed-window rate limit in D1. Throws 429 with Retry-After when `subject` exceeds `max` per window. */
async function rateLimit(c: Ctx, bucket: string, subject: string, max: number, windowMs: number): Promise<void> {
  // many local test runs share one address: in development only named test clients are limited
  if (isDev(c) && !c.req.header('x-oh-test-client')) return;
  const now = Date.now();
  const row = await c.env.DB.prepare(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?1, 1, ?2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at <= ?3 THEN ?2 ELSE rate_limits.reset_at END
     RETURNING count, reset_at`,
  )
    .bind(`${bucket}:${subject}`, now + windowMs, now)
    .first<{ count: number; reset_at: number }>();
  if (row && row.count > max) {
    const wait = Math.max(1, Math.ceil((row.reset_at - now) / 1000));
    fail('rate_limited', 'Too many attempts — please wait a little and try again', { 'Retry-After': String(wait) });
  }
  // occasional housekeeping, off the request path
  if (Math.random() < 0.02) {
    c.executionCtx.waitUntil(
      c.env.DB.batch([
        c.env.DB.prepare('DELETE FROM rate_limits WHERE reset_at < ?').bind(now),
        c.env.DB.prepare('DELETE FROM codes WHERE expires_at < ?').bind(now - CODE_MEMORY),
      ]),
    );
  }
}

// ---------------------------------------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------------------------------------

interface Auth {
  memberId: string;
  spaceId: string;
  /** SHA-256 of the device token: identifies this device without being the secret */
  device: string;
}

async function authToken(c: Ctx, token: string | undefined | null): Promise<Auth> {
  if (!isDeviceToken(token)) fail('unauthorized', 'Sign in to continue');
  const device = await sha256Hex(token);
  const row = await c.env.DB.prepare('SELECT member_id, space_id, last_seen FROM devices WHERE token_hash = ?')
    .bind(device)
    .first<{ member_id: string; space_id: string; last_seen: number }>();
  if (!row) fail('unauthorized', 'Sign in to continue');
  const now = Date.now();
  if (now - row.last_seen > DAY) {
    c.executionCtx.waitUntil(c.env.DB.prepare('UPDATE devices SET last_seen = ? WHERE token_hash = ?').bind(now, device).run());
  }
  return { memberId: row.member_id, spaceId: row.space_id, device };
}

/** Authenticates the Bearer device token. Every protected handler calls this first. */
function auth(c: Ctx): Promise<Auth> {
  const header = c.req.header('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return authToken(c, match?.[1]);
}

function raft(c: Ctx, spaceId: string) {
  return c.env.RAFT.get(c.env.RAFT.idFromName(spaceId));
}

// ---------------------------------------------------------------------------------------------------------
// Directory
// ---------------------------------------------------------------------------------------------------------

interface MemberJson {
  id: string;
  name: string;
  color: string;
  otter: Json;
  joinedAt: number;
}
interface SpaceJson {
  id: string;
  name: string;
  createdAt: number;
  members: MemberJson[];
}
type MemberRow = { id: string; name: string; color: string; otter: string; joined_at: number };

function memberJson(row: MemberRow): MemberJson {
  let otter: Json = {};
  try {
    otter = JSON.parse(row.otter) as Json;
  } catch {
    // unreadable appearance: fall back to an empty look rather than failing the whole session
  }
  return { id: row.id, name: row.name, color: row.color, otter, joinedAt: row.joined_at };
}

async function loadSpace(db: D1Database, spaceId: string): Promise<SpaceJson> {
  const [space, members] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT id, name, created_at FROM spaces WHERE id = ?').bind(spaceId),
    db.prepare('SELECT id, name, color, otter, joined_at FROM members WHERE space_id = ? ORDER BY slot').bind(spaceId),
  ]);
  const row = space?.results[0] as { id: string; name: string; created_at: number } | undefined;
  if (!row) fail('unauthorized', 'This Raft no longer exists');
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    members: ((members?.results ?? []) as MemberRow[]).map(memberJson),
  };
}

/** What every endpoint that answers "who am I" returns. */
async function sessionBody(db: D1Database, spaceId: string, memberId: string, token?: string): Promise<Record<string, unknown>> {
  const [space, key] = await Promise.all([
    loadSpace(db, spaceId),
    db.prepare('SELECT 1 AS x FROM recovery_keys WHERE member_id = ?').bind(memberId).first(),
  ]);
  return { ...(token ? { token } : {}), space, me: space.members.find((m) => m.id === memberId), recoveryKey: key !== null, now: Date.now() };
}

function insertMember(db: D1Database, id: string, spaceId: string, slot: 0 | 1, me: MemberInput, now: number): D1PreparedStatement {
  return db
    .prepare('INSERT INTO members (id, space_id, slot, name, color, otter, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, spaceId, slot, me.name, me.color, JSON.stringify(me.otter), now);
}

async function insertDevice(db: D1Database, memberId: string, spaceId: string, now: number): Promise<{ token: string; statement: D1PreparedStatement }> {
  const token = newDeviceToken();
  const statement = db
    .prepare('INSERT INTO devices (token_hash, member_id, space_id, created_at, last_seen) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), memberId, spaceId, now, now);
  return { token, statement };
}

/** Keeps only a member's most recently used devices. Answers the ones it signed out: their sockets have to go too. */
function trimDevices(db: D1Database, memberId: string): D1PreparedStatement {
  return db
    .prepare(
      `DELETE FROM devices WHERE member_id = ?1 AND token_hash NOT IN
         (SELECT token_hash FROM devices WHERE member_id = ?1 ORDER BY last_seen DESC, created_at DESC LIMIT ?2)
       RETURNING token_hash`,
    )
    .bind(memberId, MAX_DEVICES_PER_MEMBER);
}

async function createCode(c: Ctx, kind: 'invite' | 'link', a: Auth, ttl: number): Promise<{ code: string; expiresAt: number }> {
  const now = Date.now();
  const code = randomCode();
  const expiresAt = now + ttl;
  await c.env.DB.batch([
    // one live code of each kind per member: asking again replaces the previous one
    c.env.DB.prepare('DELETE FROM codes WHERE member_id = ? AND kind = ?').bind(a.memberId, kind),
    c.env.DB.prepare('INSERT INTO codes (code_hash, kind, space_id, member_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').bind(
      await sha256Hex(`${kind}:${code}`), kind, a.spaceId, a.memberId, now, expiresAt,
    ),
  ]);
  return { code: formatCode(code), expiresAt };
}

type CodeKind = 'invite' | 'link';

async function codeHash(kind: CodeKind, input: unknown): Promise<string> {
  const code = normalizeCode(input);
  if (!code) fail('bad_code', 'That code does not look right — check it and try again', undefined, 'unknown');
  return sha256Hex(`${kind}:${code}`);
}

/** Says why a code that did not work does not work. */
async function refuseCode(c: Ctx, kind: CodeKind, hash: string): Promise<never> {
  const row = await c.env.DB.prepare('SELECT expires_at, used_at FROM codes WHERE code_hash = ? AND kind = ?')
    .bind(hash, kind)
    .first<{ expires_at: number; used_at: number | null }>();
  if (row?.used_at && kind === 'invite') fail('raft_full', 'This Raft already has two partners');
  const reason = !row ? 'unknown' : row.used_at ? 'used' : 'expired';
  fail('bad_code', 'That code is not valid any more — ask for a fresh one', undefined, reason);
}

const USABLE = 'code_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > ?';

/** Marks a code used and answers what it was for. Goes last in the batch that uses it: all of it happens, or nothing. */
function spendCode(db: D1Database, kind: CodeKind, hash: string, now: number): D1PreparedStatement {
  return db.prepare(`UPDATE codes SET used_at = ? WHERE ${USABLE} RETURNING space_id, member_id`).bind(now, hash, kind, now);
}

// ---------------------------------------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------------------------------------

const app = new Hono<{ Bindings: AppEnv }>();

// CORS + origin gate. Browsers always send Origin on cross-origin and on non-GET requests; tools usually
// send none. Tokens are never ambient (no cookies), so this is defence in depth, not the auth boundary.
app.use('/api/*', async (c, next) => {
  const origin = c.req.header('origin');
  const allowed = origin !== undefined && isAllowedOrigin(origin, c.env.ALLOWED_ORIGINS, isDev(c));
  const cors: Record<string, string> = allowed
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Expose-Headers': 'ETag, Retry-After',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };

  if (c.req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: cors });
  // a page on a foreign origin may not write, and may not open the realtime socket
  const isWrite = c.req.method !== 'GET' && c.req.method !== 'HEAD';
  const isSocket = c.req.header('upgrade')?.toLowerCase() === 'websocket';
  if (origin !== undefined && !allowed && (isWrite || isSocket)) {
    return errorResponse('forbidden', 'This origin may not use the API', cors);
  }

  await next();
  if (c.res.status === 101) return; // WebSocket upgrade: the response is passed through untouched
  for (const [name, value] of Object.entries(cors)) c.res.headers.set(name, value);
  if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'no-store');
  c.res.headers.set('X-Content-Type-Options', 'nosniff');
});

app.onError((err, c) => {
  if (err instanceof HttpError) return errorResponse(err.code, err.message, err.headers, err.reason);
  console.error(JSON.stringify({ level: 'error', path: new URL(c.req.url).pathname, method: c.req.method, message: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined }));
  return errorResponse('internal', 'Something went wrong on our side — please try again');
});

app.notFound(() => errorResponse('not_found', 'No such endpoint'));

app.get('/api/health', () => json({ ok: true }));
app.get('/api/time', () => json({ now: Date.now() }));

// ---- Spaces and pairing ---------------------------------------------------------------------------------

app.post('/api/spaces', async (c) => {
  await rateLimit(c, 'create', clientKey(c), 10, HOUR);
  const body = await readJson(c);
  const me = cleanMember(body.me);
  if (!me) fail('invalid', 'A name, a colour and an otter are needed to start a Raft');
  const name = body.name === undefined ? 'Our Raft' : cleanSpaceName(body.name);
  if (!name) fail('invalid', 'The Raft name must be 1–60 characters');
  const now = Date.now();
  const spaceId = randomId(20);
  const memberId = randomId(12);
  const device = await insertDevice(c.env.DB, memberId, spaceId, now);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO spaces (id, name, created_at) VALUES (?, ?, ?)').bind(spaceId, name, now),
    insertMember(c.env.DB, memberId, spaceId, 0, me, now),
    device.statement,
  ]);
  return json(await sessionBody(c.env.DB, spaceId, memberId, device.token), 201);
});

/** Whose Raft a code belongs to, before joining. Shares its limit with joining: it answers the same guess. */
app.post('/api/spaces/peek', async (c) => {
  await rateLimit(c, 'join', clientKey(c), 10, 10 * MINUTE);
  const hash = await codeHash('invite', (await readJson(c)).code);
  const row = await c.env.DB.prepare(
    `SELECT s.name AS raft, m.name, m.color, m.otter, m.id, m.joined_at, codes.expires_at FROM codes
       JOIN spaces s ON s.id = codes.space_id JOIN members m ON m.id = codes.member_id
      WHERE ${USABLE}`,
  )
    .bind(hash, 'invite', Date.now())
    .first<MemberRow & { raft: string; expires_at: number }>();
  if (!row) return refuseCode(c, 'invite', hash);
  const { name, color, otter } = memberJson(row);
  return json({ raftName: row.raft, inviter: { name, color, otter }, expiresAt: row.expires_at });
});

app.post('/api/spaces/join', async (c) => {
  await rateLimit(c, 'join', clientKey(c), 10, 10 * MINUTE);
  const body = await readJson(c);
  const me = cleanMember(body.me);
  if (!me) fail('invalid', 'A name, a colour and an otter are needed to join a Raft');
  const hash = await codeHash('invite', body.code);
  if (body.attemptId !== undefined && !(isValidName(body.attemptId) && body.attemptId.length >= 16)) {
    fail('invalid', 'attemptId must be 16–80 random characters of [A-Za-z0-9._-]');
  }
  const joinKey = body.attemptId === undefined ? null : await sha256Hex(`join:${hash}:${body.attemptId as string}`);

  let seat = joinKey ? await seatOf(c.env.DB, joinKey, hash) : null;
  if (!seat) {
    const now = Date.now();
    const memberId = randomId(12);
    const token = newDeviceToken();
    const db = c.env.DB;
    let raftId: string | undefined;
    try {
      // One transaction. Slot 1 is unique per space: a Raft can never get a third member, even under a race.
      const results = await db.batch<{ space_id: string }>([
        db.prepare(
          `INSERT INTO members (id, space_id, slot, name, color, otter, joined_at, join_key)
             SELECT ?, space_id, 1, ?, ?, ?, ?, ? FROM codes WHERE ${USABLE}`,
        ).bind(memberId, me.name, me.color, JSON.stringify(me.otter), now, joinKey, hash, 'invite', now),
        db.prepare(
          `INSERT INTO devices (token_hash, member_id, space_id, created_at, last_seen)
             SELECT ?, ?, space_id, ?, ? FROM codes WHERE ${USABLE}`,
        ).bind(await sha256Hex(token), memberId, now, now, hash, 'invite', now),
        spendCode(db, 'invite', hash, now),
      ]);
      raftId = results[2]?.results[0]?.space_id;
    } catch (err) {
      if (!/UNIQUE|constraint/i.test(String(err))) throw err;
    }
    if (raftId) {
      c.executionCtx.waitUntil(raft(c, raftId).notifySpace());
      return json(await sessionBody(db, raftId, memberId, token), 201);
    }
    // the same attempt may just have won a race against itself
    seat = joinKey ? await seatOf(db, joinKey, hash) : null;
    if (!seat) return refuseCode(c, 'invite', hash);
  }
  // the first answer never arrived: same seat, new token
  const device = await insertDevice(c.env.DB, seat.id, seat.space_id, Date.now());
  await device.statement.run();
  return json(await sessionBody(c.env.DB, seat.space_id, seat.id, device.token), 201);
});

/** The seat an earlier try of the same join attempt got, while its code has not expired. */
function seatOf(db: D1Database, joinKey: string, hash: string): Promise<{ id: string; space_id: string } | null> {
  return db
    .prepare('SELECT m.id, m.space_id FROM members m JOIN codes ON codes.code_hash = ? AND codes.expires_at > ? WHERE m.join_key = ?')
    .bind(hash, Date.now(), joinKey)
    .first<{ id: string; space_id: string }>();
}

app.post('/api/invite', async (c) => {
  const a = await auth(c);
  await rateLimit(c, 'invite', a.memberId, 20, HOUR);
  const count = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM members WHERE space_id = ?').bind(a.spaceId).first<{ n: number }>();
  if ((count?.n ?? 0) >= 2) fail('raft_full', 'This Raft already has two partners');
  return json(await createCode(c, 'invite', a, INVITE_TTL));
});

app.post('/api/devices/link', async (c) => {
  const a = await auth(c);
  await rateLimit(c, 'link', a.memberId, 20, HOUR);
  return json(await createCode(c, 'link', a, LINK_TTL));
});

app.post('/api/devices/claim', async (c) => {
  await rateLimit(c, 'claim', clientKey(c), 10, 10 * MINUTE);
  const hash = await codeHash('link', (await readJson(c)).code);
  const now = Date.now();
  const token = newDeviceToken();
  const db = c.env.DB;
  const results = await db.batch<{ space_id: string; member_id: string }>([
    db.prepare(
      `INSERT INTO devices (token_hash, member_id, space_id, created_at, last_seen)
         SELECT ?, member_id, space_id, ?, ? FROM codes WHERE ${USABLE}`,
    ).bind(await sha256Hex(token), now, now, hash, 'link', now),
    spendCode(db, 'link', hash, now),
  ]);
  const link = results[1]?.results[0];
  if (!link) return refuseCode(c, 'link', hash);
  await dropOldDevices(c, link.space_id, link.member_id);
  return json(await sessionBody(db, link.space_id, link.member_id, token), 201);
});

/** Signs out the devices beyond the limit, sockets included. */
async function dropOldDevices(c: Ctx, spaceId: string, memberId: string): Promise<void> {
  const { results } = await trimDevices(c.env.DB, memberId).run<{ token_hash: string }>();
  await dropPush(c.env.DB, 'device_id', ...results.map((r) => r.token_hash));
  for (const { token_hash } of results) c.executionCtx.waitUntil(raft(c, spaceId).dropDevice(token_hash));
}

// ---- Raft keys: back in after losing the only device ------------------------------------------------------

/** The hash a phone derives from its member's words opens the account, so the table holds only a hash of it. */
function recoveryHash(input: unknown): Promise<string> | null {
  return typeof input === 'string' && /^[0-9a-f]{64}$/.test(input) ? sha256Hex(`recovery:${input}`) : null;
}

/** Sets my Raft key, replacing the one before; `keyHash: null` takes it away. */
app.put('/api/recovery/key', async (c) => {
  const a = await auth(c);
  await rateLimit(c, 'recovery', a.memberId, 20, HOUR);
  const { keyHash } = await readJson(c);
  if (keyHash === null) {
    await c.env.DB.prepare('DELETE FROM recovery_keys WHERE member_id = ?').bind(a.memberId).run();
  } else {
    const hash = await recoveryHash(keyHash);
    if (!hash) fail('invalid', 'keyHash must be 64 hexadecimal digits');
    try {
      await c.env.DB.prepare(
        `INSERT INTO recovery_keys (member_id, space_id, key_hash, created_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (member_id) DO UPDATE SET key_hash = excluded.key_hash, created_at = excluded.created_at`,
      )
        .bind(a.memberId, a.spaceId, hash, Date.now())
        .run();
    } catch (err) {
      if (/UNIQUE/i.test(String(err))) fail('conflict', 'Please make a new Raft key');
      throw err;
    }
  }
  c.executionCtx.waitUntil(raft(c, a.spaceId).notifySpace()); // my other devices show whether I have one
  return json(await sessionBody(c.env.DB, a.spaceId, a.memberId));
});

/** Signs a device in with a Raft key. Every key that does not match gets the same answer. */
app.post('/api/recovery/redeem', async (c) => {
  await rateLimit(c, 'redeem', clientKey(c), 10, 10 * MINUTE);
  const hash = await recoveryHash((await readJson(c)).keyHash);
  const row = hash
    ? await c.env.DB.prepare('SELECT member_id, space_id FROM recovery_keys WHERE key_hash = ?').bind(hash).first<{ member_id: string; space_id: string }>()
    : null;
  if (!row) fail('bad_code', 'Those words do not open a Raft — check them and try again', undefined, 'unknown');
  const device = await insertDevice(c.env.DB, row.member_id, row.space_id, Date.now());
  await device.statement.run();
  await dropOldDevices(c, row.space_id, row.member_id);
  return json(await sessionBody(c.env.DB, row.space_id, row.member_id, device.token), 201);
});

/** Sign this device out: its token stops working and its sockets are closed. */
app.delete('/api/devices/current', async (c) => {
  const a = await auth(c);
  await dropPush(c.env.DB, 'device_id', a.device); // first: a phone that is signed out must never ring again
  await c.env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(a.device).run();
  c.executionCtx.waitUntil(raft(c, a.spaceId).dropDevice(a.device));
  return json({ ok: true });
});

// ---- Me and the Raft ------------------------------------------------------------------------------------

app.get('/api/me', async (c) => {
  const a = await auth(c);
  return json(await sessionBody(c.env.DB, a.spaceId, a.memberId));
});

app.patch('/api/me', async (c) => {
  const a = await auth(c);
  const body = await readJson(c);
  const sets: string[] = [];
  const values: unknown[] = [];
  if (body.name !== undefined) {
    const name = cleanName(body.name);
    if (!name) fail('invalid', 'Names must be 1–40 characters');
    sets.push('name = ?');
    values.push(name);
  }
  if (body.color !== undefined) {
    const color = cleanColor(body.color);
    if (!color) fail('invalid', 'Colours look like #1a2b3c');
    sets.push('color = ?');
    values.push(color);
  }
  if (body.otter !== undefined) {
    const otter = cleanOtter(body.otter);
    if (!otter) fail('invalid', 'That otter look is not valid');
    sets.push('otter = ?');
    values.push(JSON.stringify(otter));
  }
  if (sets.length) {
    // `sets` holds only the fixed fragments above; every value is bound
    await c.env.DB.prepare(`UPDATE members SET ${sets.join(', ')} WHERE id = ? AND space_id = ?`)
      .bind(...values, a.memberId, a.spaceId)
      .run();
    c.executionCtx.waitUntil(raft(c, a.spaceId).notifySpace());
  }
  return json(await sessionBody(c.env.DB, a.spaceId, a.memberId));
});

app.patch('/api/space', async (c) => {
  const a = await auth(c);
  const body = await readJson(c);
  const name = cleanSpaceName(body.name);
  if (!name) fail('invalid', 'The Raft name must be 1–60 characters');
  await c.env.DB.prepare('UPDATE spaces SET name = ? WHERE id = ?').bind(name, a.spaceId).run();
  c.executionCtx.waitUntil(raft(c, a.spaceId).notifySpace());
  return json(await sessionBody(c.env.DB, a.spaceId, a.memberId));
});

/** Irreversibly deletes the caller's Raft: documents, images, pairing codes, members and every device token. */
app.delete('/api/space', async (c) => {
  const a = await auth(c);
  // an explicit confirmation guards against a stray call; it is the caller's own space id
  if (c.req.query('confirm') !== a.spaceId) fail('invalid', 'Deleting a Raft needs ?confirm=<space id>');
  await raft(c, a.spaceId).destroy();
  await dropPush(c.env.DB, 'space_id', a.spaceId);
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM blobs WHERE space_id = ?').bind(a.spaceId),
    c.env.DB.prepare('DELETE FROM codes WHERE space_id = ?').bind(a.spaceId),
    c.env.DB.prepare('DELETE FROM recovery_keys WHERE space_id = ?').bind(a.spaceId),
    c.env.DB.prepare('DELETE FROM devices WHERE space_id = ?').bind(a.spaceId),
    c.env.DB.prepare('DELETE FROM members WHERE space_id = ?').bind(a.spaceId),
    c.env.DB.prepare('DELETE FROM spaces WHERE id = ?').bind(a.spaceId),
  ]);
  // again: until the tokens were gone, the other phone could still reconnect and write
  await raft(c, a.spaceId).destroy();
  return json({ ok: true });
});

// ---- Web push: the routes are in ./push.ts --------------------------------------------------------------

mountPush(app, {
  auth, raft, readJson,
  members: async (c, spaceId) => (await loadSpace(c.env.DB, spaceId)).members,
  limit: (c, device) => rateLimit(c, 'push', device, 60, HOUR),
});

// ---- Documents ------------------------------------------------------------------------------------------

app.get('/api/docs', async (c) => {
  const a = await auth(c);
  const coll = c.req.query('coll');
  if (!isValidName(coll)) fail('invalid', 'coll must be 1–80 characters of [A-Za-z0-9._-]');
  const sinceText = c.req.query('since') ?? '0';
  if (!/^\d{1,15}$/.test(sinceText)) fail('invalid', 'since must be a non-negative integer');
  return jsonText(await raft(c, a.spaceId).read(a.memberId, coll, Number(sinceText), c.req.query('cont') === '1'));
});

/** Many collections in one read: what a phone asks for when the app starts. */
app.post('/api/docs/query', async (c) => {
  const a = await auth(c);
  const { q } = await readJson(c, QUERY_BODY_BYTES);
  try {
    validateQueries(q);
  } catch (err) {
    if (err instanceof OpError) fail(err.code, err.message);
    throw err;
  }
  return jsonText(await raft(c, a.spaceId).readMany(a.memberId, q.map(({ coll, since, cont }) => ({ coll, since, cont }))));
});

app.post('/api/docs/batch', async (c) => {
  const a = await auth(c);
  const body = await readJson(c, LIMITS.batchBytes);
  const result = await raft(c, a.spaceId).batch(a.memberId, body);
  return jsonText(result.body, result.code === null ? 200 : STATUS[result.code]);
});

/** Everything the caller can see in their Raft, streamed as one JSON document. */
app.get('/api/export', async (c) => {
  const a = await auth(c);
  const space = await loadSpace(c.env.DB, a.spaceId);
  // Only the caller's own uploads: a blob id is all it takes to read an image, and the partner's may belong
  // to private documents. Ids the partner shared are in the exported documents anyway.
  const blobs = await c.env.DB.prepare(
    'SELECT id, type, size, created_at, member_id FROM blobs WHERE space_id = ? AND member_id = ? ORDER BY created_at',
  )
    .bind(a.spaceId, a.memberId)
    .all<{ id: string; type: string; size: number; created_at: number; member_id: string }>();
  const stub = raft(c, a.spaceId);
  const encoder = new TextEncoder();
  const head = JSON.stringify({
    format: 'otter-half-export',
    version: 1,
    exportedAt: Date.now(),
    space,
    me: a.memberId,
    blobs: blobs.results.map((b) => ({ id: b.id, type: b.type, size: b.size, createdAt: b.created_at, createdBy: b.member_id })),
  });
  let after: { coll: string; id: string } | null = null;
  let first = true;
  let finished = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(head.slice(0, -1) + ',"docs":['));
    },
    async pull(controller) {
      if (finished) return;
      const page = await stub.exportPage(a.memberId, after);
      let chunk = '';
      for (const doc of page.docs) {
        chunk += (first ? '' : ',') + doc;
        first = false;
      }
      if (chunk) controller.enqueue(encoder.encode(chunk));
      after = page.next;
      if (!after) {
        finished = true;
        controller.enqueue(encoder.encode(']}'));
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="otter-half-export.json"',
    },
  });
});

// ---- Images ---------------------------------------------------------------------------------------------

app.put('/api/blobs/:id', async (c) => {
  const a = await auth(c);
  const id = c.req.param('id');
  if (!isValidBlobId(id)) fail('invalid', 'Blob ids are 32 random characters of [A-Za-z0-9]');
  await rateLimit(c, 'blob', a.memberId, 300, DAY);
  const bytes = await readBody(c.req.raw, LIMITS.blobBytes);
  if (bytes.byteLength === 0) fail('invalid', 'The image is empty');
  const type = sniffImage(bytes);
  if (!type) fail('invalid', 'Only JPEG, PNG, WebP, GIF and AVIF images can be stored');
  const usage = await c.env.DB.prepare('SELECT COALESCE(SUM(size), 0) AS bytes FROM blobs WHERE space_id = ?').bind(a.spaceId).first<{ bytes: number }>();
  if ((usage?.bytes ?? 0) + bytes.byteLength > BLOB_QUOTA_BYTES) fail('too_large', 'This Raft has used all of its photo storage');
  const now = Date.now();
  // ids are write-once: an existing id is never replaced, whoever owns it
  const result = await c.env.DB.prepare('INSERT INTO blobs (id, space_id, member_id, type, size, created_at, data) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
    .bind(id, a.spaceId, a.memberId, type, bytes.byteLength, now, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    .run();
  if (!result.meta.changes) fail('conflict', 'That blob id is already in use');
  return json({ id, type, size: bytes.byteLength }, 201);
});

app.get('/api/blobs/:id', async (c) => {
  const id = c.req.param('id');
  // the unguessable id is the capability (an <img> tag cannot authenticate); unknown ids are simply 404
  if (!isValidBlobId(id)) fail('not_found', 'No such image');
  const etag = `"${id}"`;
  const caching = {
    'Cache-Control': 'private, max-age=31536000, immutable',
    ETag: etag,
  };
  if (c.req.header('if-none-match') === etag) {
    const exists = await c.env.DB.prepare('SELECT 1 AS x FROM blobs WHERE id = ?').bind(id).first();
    if (exists) return new Response(null, { status: 304, headers: caching });
  }
  const row = await c.env.DB.prepare('SELECT type, data FROM blobs WHERE id = ?').bind(id).first<{ type: string; data: ArrayBuffer | number[] }>();
  if (!row) fail('not_found', 'No such image');
  const data = row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : Uint8Array.from(row.data);
  return new Response(data, {
    headers: {
      ...caching,
      'Content-Type': row.type, // from the magic bytes at upload, never from the client
      'Content-Length': String(data.byteLength),
      'Content-Disposition': 'inline',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'cross-origin',
    },
  });
});

app.delete('/api/blobs/:id', async (c) => {
  const a = await auth(c);
  const id = c.req.param('id');
  if (!isValidBlobId(id)) fail('not_found', 'No such image');
  // scoped to the caller's space: a member of another Raft cannot delete this blob even with its id
  await c.env.DB.prepare('DELETE FROM blobs WHERE id = ? AND space_id = ?').bind(id, a.spaceId).run();
  return json({ ok: true });
});

// ---- Realtime -------------------------------------------------------------------------------------------

app.get('/api/ws', async (c) => {
  if (c.req.header('upgrade')?.toLowerCase() !== 'websocket') {
    return new Response('Expected a WebSocket upgrade', { status: 426 });
  }
  const a = await authToken(c, c.req.query('token'));
  // forward the upgrade to the Raft's Durable Object without the token, with the authenticated identity
  const url = new URL(c.req.url);
  url.searchParams.delete('token');
  const headers = new Headers(c.req.raw.headers);
  headers.set('x-oh-member', a.memberId);
  headers.set('x-oh-device', a.device);
  return raft(c, a.spaceId).fetch(new Request(url.toString(), { method: 'GET', headers }));
});

// ---- Development only -----------------------------------------------------------------------------------

/** Creates a Raft with two members (or one, with { "solo": true }) and returns their device tokens. */
app.post('/api/dev/pair', async (c) => {
  if (!isDev(c)) fail('not_found', 'No such endpoint');
  const body = await readJson(c);
  const a = cleanMember(body.a) ?? { name: 'Avery', color: '#0f766e', otter: { fur: '#8a5a3c', belly: '#f1dfc4', eyes: 'round' } };
  const b = cleanMember(body.b) ?? { name: 'Blake', color: '#e2725b', otter: { fur: '#5b4636', belly: '#ecd9bd', eyes: 'sparkle' } };
  const solo = body.solo === true;
  const now = Date.now();
  const spaceId = randomId(20);
  const aId = randomId(12);
  const bId = randomId(12);
  const aDevice = await insertDevice(c.env.DB, aId, spaceId, now);
  const bDevice = await insertDevice(c.env.DB, bId, spaceId, now);
  const statements = [
    c.env.DB.prepare('INSERT INTO spaces (id, name, created_at) VALUES (?, ?, ?)').bind(spaceId, cleanSpaceName(body.name) ?? 'Test Raft', now),
    insertMember(c.env.DB, aId, spaceId, 0, a, now),
    aDevice.statement,
  ];
  if (!solo) statements.push(insertMember(c.env.DB, bId, spaceId, 1, b, now + 1), bDevice.statement);
  await c.env.DB.batch(statements);
  const space = await loadSpace(c.env.DB, spaceId);
  return json(
    {
      spaceId,
      space,
      a: { token: aDevice.token, member: space.members[0] },
      b: solo ? null : { token: bDevice.token, member: space.members[1] },
    },
    201,
  );
});

export default app;
