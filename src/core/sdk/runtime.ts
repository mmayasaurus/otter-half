// The browser runtime of the data layer: device token, REST calls, session, server clock, the one
// realtime socket (backoff reconnect + resume), presence, channels — and the `db` facade over the sync
// engine. Importing this module is safe anywhere (node, tests, workers): it only starts when a window exists.

import { SyncEngine, toWireOp } from './engine';
import { createIdGenerator, randomToken } from './ids';
import { createDocsLoader } from './loader';
import {
  LIMITS, byteLength, cloneJson, equalJson, isValidName,
  type ClientMsg, type DocsAnswer, type DocsPage, type DocsQuery, type ServerMsg, type WireOp, type WirePresence,
} from './protocol';
import { createConnectionReport } from './report';
import { openKV, type KV } from './store';
import {
  ApiError, ConflictError, OfflineError,
  type BatchOp, type Channel, type CodeTicket, type ConnectionState, type Doc, type ExportBundle, type Json,
  type Member, type MemberInit, type Presence, type RaftPreview, type Session, type Space, type SyncError, type WriteOpts,
} from './types';

type Listener = () => void;

const hasWindow = typeof window !== 'undefined' && typeof document !== 'undefined';
const isDevBuild = Boolean(import.meta.env?.DEV);

/** '' in development (same origin, Vite proxies /api) or the deployed Worker origin in production. */
export const API_BASE: string = String(import.meta.env?.VITE_API_URL ?? '').replace(/\/+$/, '');

function socketBase(): string {
  if (API_BASE) return API_BASE.replace(/^http/i, 'ws');
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
}

// ---------------------------------------------------------------------------------------------------------
// Small local storage (token, cached session, clock offset)
// ---------------------------------------------------------------------------------------------------------

const K_TOKEN = 'oh.token';
const K_SESSION = 'oh.session';
const K_ENDED = 'oh.ended'; // who ended the last sign-in on this device
const K_CLOCK = 'oh.clock';
const K_TAB = 'oh.tab'; // sessionStorage marker: this tab has its own (dev) sign-in

function storageOf(kind: 'local' | 'session'): Storage | null {
  if (!hasWindow) return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null; // storage blocked
  }
}

let tabScoped = false;

/** Where this page keeps its sign-in: the device, or only this tab after a dev sign-in. */
function area(): Storage | null {
  return storageOf(tabScoped ? 'session' : 'local');
}

function readItem(key: string): string | null {
  try {
    return area()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string | null): void {
  try {
    if (value === null) area()?.removeItem(key);
    else area()?.setItem(key, value);
  } catch {
    // storage full or blocked: the session lives for this page only
  }
}

let memoryToken: string | null = null;

function getToken(): string | null {
  return readItem(K_TOKEN) ?? memoryToken;
}

function setToken(token: string | null): void {
  memoryToken = token;
  if (token) writeItem(K_ENDED, null);
  writeItem(K_TOKEN, token);
}

/** Dev builds only: `#devtoken=<token>` signs this tab in as that device and is removed from the URL. */
function consumeDevToken(): void {
  if (!isDevBuild || !hasWindow) return;
  const session = storageOf('session');
  try {
    tabScoped = session?.getItem(K_TAB) === '1';
  } catch {
    // storage blocked: the token below lives in memory
  }
  const match = /(^#|[#&])devtoken=([^&]*)/.exec(location.hash);
  if (!match) return;
  const token = decodeURIComponent(match[2] ?? '');
  if (token) {
    try {
      session?.setItem(K_TAB, '1');
    } catch {
      // storage blocked
    }
    tabScoped = true;
    if (readItem(K_TOKEN) !== token) writeItem(K_SESSION, null);
    setToken(token);
  }
  const rest = location.hash.replace(/(^#|&)devtoken=[^&]*/, '$1').replace(/^#&/, '#').replace(/^#$/, '');
  history.replaceState(history.state, '', location.pathname + location.search + rest);
}

// ---------------------------------------------------------------------------------------------------------
// Server clock and ids
// ---------------------------------------------------------------------------------------------------------

let clockOffset = 0;
let clockRtt = Infinity;
let clockAt = 0; // performance.now() of the accepted sample
/** `Date.now() - performance.now()` when the offset was last known to be right. */
let clockMark: number | null = null;

/** performance.now(), or the wall clock where there is none. */
const steadyNow = (): number => (typeof performance === 'undefined' ? Date.now() : performance.now());
const clockGap = (): number => Date.now() - steadyNow();

/** The phone's clock was set by hand since the last sample, or the phone slept: both look the same from here. */
const clockMoved = (): boolean => clockMark !== null && Math.abs(clockGap() - clockMark) > 2_000;

/** Server-synchronised epoch milliseconds. Use instead of Date.now(). */
export function now(): number {
  return Date.now() + clockOffset;
}

/** Unique, time-sortable id — the same order on both phones. */
export const newId = createIdGenerator(now);

function clockSample(serverNow: number, rtt: number, receivedAt: number): void {
  if (!Number.isFinite(serverNow)) return;
  const offset = Math.round(serverNow + rtt / 2 - receivedAt);
  if (clockMoved()) {
    // An answer that agrees with the old offset means the phone only slept: the better sample stays. Anything else is
    // taken however slow it was, because the old offset is wrong by at least two seconds.
    clockMark = clockGap();
    if (Math.abs(offset - clockOffset) <= rtt / 2 + 250) return;
  } else {
    // Prefer the sample with the shortest round trip, but let it age out.
    if (rtt > 15_000 || (rtt > clockRtt && steadyNow() - clockAt < 10 * 60_000)) return;
    clockMark = clockGap();
  }
  clockRtt = rtt;
  clockAt = steadyNow();
  clockOffset = offset;
  try {
    storageOf('local')?.setItem(K_CLOCK, String(clockOffset));
  } catch {
    // ignore
  }
}

let clockAsk: Promise<number | null> | null = null;
let clockAskedAt = -Infinity;

/** Asks the server for its time and corrects now(). Resolves with that time, or null when it cannot be reached. */
function syncClock(): Promise<number | null> {
  clockAskedAt = steadyNow();
  clockAsk ??= request<{ now: number }>('GET', '/api/time', { auth: false })
    .then(() => now())
    .catch(() => null)
    .finally(() => {
      clockAsk = null;
    });
  return clockAsk;
}

/** Runs every second while connected: a clock that was set by hand is noticed without leaving the app. */
function watchClock(): void {
  if (clockMoved() && steadyNow() - clockAskedAt > 5_000) void syncClock();
}

// ---------------------------------------------------------------------------------------------------------
// REST
// ---------------------------------------------------------------------------------------------------------

const REQUEST_TIMEOUT = 20_000;
const UPLOAD_TIMEOUT = 90_000;

interface RequestOpts {
  body?: unknown;
  raw?: Blob;
  /** send the device token (default true) */
  auth?: boolean;
}

/** One API call. Rejects with OfflineError (unreachable) or ApiError (refused). */
export async function request<T>(method: string, path: string, opts: RequestOpts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = opts.auth === false ? null : getToken();
  if (opts.auth !== false) {
    if (!token) throw new ApiError('unauthorized', 'Not signed in', 401);
    headers.Authorization = `Bearer ${token}`;
  }
  let body: BodyInit | undefined;
  if (opts.raw) {
    body = opts.raw;
    headers['Content-Type'] = opts.raw.type || 'application/octet-stream';
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers['Content-Type'] = 'application/json';
  }
  const sentAt = steadyNow();
  let res: Response;
  try {
    const signal = AbortSignal.timeout(opts.raw ? UPLOAD_TIMEOUT : REQUEST_TIMEOUT);
    res = await fetch(`${API_BASE}${path}`, { method, headers, body, cache: 'no-store', signal });
  } catch {
    throw new OfflineError();
  }
  const rtt = steadyNow() - sentAt;
  const receivedAt = Date.now();
  let data: unknown = null;
  const isJsonBody = (res.headers.get('content-type') ?? '').includes('application/json');
  if (isJsonBody) {
    try {
      data = await res.json();
    } catch {
      if (res.ok) throw new OfflineError(); // the connection dropped in the middle of the answer
    }
  }
  if (!res.ok) {
    const error = (data as { error?: { code?: string; message?: string; reason?: string } } | null)?.error;
    if (!error && res.status >= 500) throw new OfflineError('The server cannot be reached right now'); // a proxy answered, not the API
    if (res.status === 401 && token && token === getToken()) void signedOutByServer();
    const retryAfter = Number(res.headers.get('retry-after') ?? NaN);
    throw new ApiError(error?.code ?? 'internal', error?.message ?? `Request failed (${res.status})`, res.status, {
      reason: error?.reason,
      retryAfter: retryAfter > 0 ? retryAfter : undefined,
    });
  }
  const serverNow = (data as { now?: unknown } | null)?.now;
  if (typeof serverNow === 'number') clockSample(serverNow, rtt, receivedAt);
  return data as T;
}

// ---------------------------------------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------------------------------------

const SIGNED_OUT: Session = { status: 'signed-out', space: null, me: null, partner: null };
let sessionState: Session = hasWindow ? { status: 'loading', space: null, me: null, partner: null } : SIGNED_OUT;
const sessionSubs = new Set<Listener>();
let sessionRetry: ReturnType<typeof setTimeout> | null = null;
let lastSessionCheck = 0;

/** Signed out, and by whom: kept until the next sign-in, also across a reload. */
function signedOut(): Session {
  const by = readItem(K_ENDED);
  return by === 'me' || by === 'server' ? { ...SIGNED_OUT, endedBy: by } : SIGNED_OUT;
}

function setSessionState(next: Session): void {
  if (JSON.stringify(next) === JSON.stringify(sessionState)) return;
  sessionState = next;
  syncEngineToSession();
  for (const fn of [...sessionSubs]) fn();
}

/** The member object we already hand out, when it still says the same: nothing depending on it has to run again. */
function known(member: Member): Member {
  const { me, partner } = sessionState;
  const cur = me?.id === member.id ? me : partner?.id === member.id ? partner : null;
  return cur && equalJson(cur as unknown as Json, member as unknown as Json) ? cur : member;
}

function applySession(raw: Space, meId: string, recoveryKey?: boolean): Session {
  const space = { ...raw, members: raw.members.map(known) };
  const me = space.members.find((m) => m.id === meId) ?? null;
  if (!me) {
    setSessionState(signedOut());
    return sessionState;
  }
  const partner = space.members.find((m) => m.id !== meId) ?? null;
  writeItem(K_SESSION, JSON.stringify({ space, me: meId, recoveryKey }));
  setSessionState({ status: 'ready', space, me, partner, ...(recoveryKey === undefined ? {} : { recoveryKey }) });
  return sessionState;
}

interface SessionPayload {
  token?: string;
  space: Space;
  me: Member;
  recoveryKey?: boolean;
  now?: number;
}

function adopt(payload: SessionPayload): Space {
  if (payload.token) setToken(payload.token);
  applySession(payload.space, payload.me.id, payload.recoveryKey);
  return payload.space;
}

// Answers about the session can overtake each other. Requests are numbered as they start; an answer older than the
// one applied last is dropped, and when requests overlapped the session is read once more after the last of them.
let sessionAsks = 0;
let sessionApplied = 0;
let sessionUnderway = 0;
let sessionOverlap = false;

/** Reads or changes my session as this device, and applies the answer. */
async function askSession(method: string, path: string, body?: unknown): Promise<SessionPayload> {
  const ask = ++sessionAsks;
  const token = getToken();
  if (sessionUnderway++ > 0) sessionOverlap = true;
  try {
    const payload = await request<SessionPayload>(method, path, body === undefined ? {} : { body });
    // else: signed out or switched while we were asking, or overtaken by a newer answer
    if (getToken() === token && ask > sessionApplied) {
      sessionApplied = ask;
      adopt(payload);
    }
    return payload;
  } finally {
    if (--sessionUnderway === 0 && sessionOverlap) {
      sessionOverlap = false;
      if (token && getToken() === token) void refreshSession();
    }
  }
}

/** Re-reads who we are from the server. Offline: keeps what we have and tries again later. */
async function refreshSession(): Promise<void> {
  if (!getToken()) {
    setSessionState(signedOut());
    return;
  }
  lastSessionCheck = Date.now();
  try {
    await askSession('GET', '/api/me');
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return; // handled by signedOutByServer()
    if (sessionState.status === 'loading' && !sessionRetry) {
      sessionRetry = setTimeout(() => {
        sessionRetry = null;
        void refreshSession();
      }, 3_000);
    }
  }
}

async function clearLocal(endedBy: 'me' | 'server'): Promise<void> {
  const kv = engineKV;
  stopEngine();
  writeItem(K_ENDED, endedBy); // before the token: other tabs act on that one
  setToken(null);
  writeItem(K_SESSION, null);
  setSessionState(signedOut());
  // emptied rather than deleted: deleting a database waits for every open tab to let go of it
  await kv?.clear();
}

/** The server no longer knows this device (signed out elsewhere, or the Raft was deleted). */
async function signedOutByServer(): Promise<void> {
  await clearLocal('server');
}

function requireSession(): { space: Space; me: Member } {
  const { space, me } = sessionState;
  if (!space || !me) throw new ApiError('unauthorized', 'Not signed in', 401);
  return { space, me };
}

const K_JOIN = 'oh.join';

/** The id of the current attempt to join with `code`: the same until it is settled, also after a restart. */
function joinAttempt(code: string): string {
  const wanted = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  try {
    const kept = JSON.parse(readItem(K_JOIN) ?? 'null') as { code?: string; id?: string } | null;
    if (kept?.code === wanted && kept.id) return kept.id;
  } catch {
    // unreadable: a new attempt
  }
  const id = randomToken(32);
  writeItem(K_JOIN, JSON.stringify({ code: wanted, id }));
  return id;
}

function forgetJoinAttempt(): void {
  writeItem(K_JOIN, null);
}

export const session = {
  /** The current session (stable identity until it changes). */
  get: (): Session => sessionState,
  subscribe(cb: Listener): () => void {
    sessionSubs.add(cb);
    return () => {
      sessionSubs.delete(cb);
    };
  },
  /** Starts a new Raft with you as its first member and signs this device in. */
  async createSpace(me: MemberInit, opts: { name?: string } = {}): Promise<Space> {
    return adopt(await request<SessionPayload>('POST', '/api/spaces', { auth: false, body: { me, name: opts.name } }));
  },
  /** Whose Raft an invite code belongs to. Looking neither joins nor uses up the code. */
  peek(code: string): Promise<RaftPreview> {
    return request<RaftPreview>('POST', '/api/spaces/peek', { auth: false, body: { code } });
  },
  /**
   * Joins your partner's Raft with their invite code and signs this device in. When the answer gets lost, calling
   * it again with the same code on the same phone returns the seat that was taken the first time.
   */
  async joinSpace(code: string, me: MemberInit): Promise<Space> {
    const attemptId = joinAttempt(code);
    try {
      const space = adopt(await request<SessionPayload>('POST', '/api/spaces/join', { auth: false, body: { code, me, attemptId } }));
      forgetJoinAttempt();
      return space;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'bad_code') forgetJoinAttempt();
      throw err;
    }
  },
  /** A fresh invite code for your partner (single use, expires; replaces your previous one). */
  invite(): Promise<CodeTicket> {
    return request<CodeTicket>('POST', '/api/invite');
  },
  /** Changes your name, colour or otter. */
  async updateMe(patch: Partial<MemberInit>): Promise<Member> {
    return (await askSession('PATCH', '/api/me', patch)).me;
  },
  /** Renames the Raft. */
  async updateSpace(patch: { name: string }): Promise<Space> {
    return (await askSession('PATCH', '/api/space', patch)).space;
  },
  /** A short-lived code that signs another of your devices in as you. */
  linkDevice(): Promise<CodeTicket> {
    return request<CodeTicket>('POST', '/api/devices/link');
  },
  /** Signs this device in with a code from linkDevice() on another device. */
  async claimDevice(code: string): Promise<Space> {
    return adopt(await request<SessionPayload>('POST', '/api/devices/claim', { auth: false, body: { code } }));
  },
  /**
   * Sets the hash of my Raft key — the way back in after losing my only device — or removes it (null). 64 hex
   * digits derived from the member's words on the phone; the words themselves never leave it.
   */
  async setRecoveryKey(keyHash: string | null): Promise<void> {
    await askSession('PUT', '/api/recovery/key', { keyHash });
  },
  /** Signs this device in as the member whose Raft key has this hash. ApiError 'bad_code' when there is none. */
  async redeemRecoveryKey(keyHash: string): Promise<Space> {
    return adopt(await request<SessionPayload>('POST', '/api/recovery/redeem', { auth: false, body: { keyHash } }));
  },
  /** Signs this device out and erases its local copy. Writes that never reached the server are lost. */
  async signOut(): Promise<void> {
    if (engine && socketReady) await Promise.race([engine.flush(), delay(1_500)]);
    try {
      await request('DELETE', '/api/devices/current');
    } catch {
      // offline or already signed out: the local sign-out still happens
    }
    await clearLocal('me');
  },
  /** Everything you can see in the Raft, as plain JSON. */
  exportAll(): Promise<ExportBundle> {
    return request<ExportBundle>('GET', '/api/export');
  },
  /** Irreversibly deletes the whole Raft for both partners, then signs this device out. */
  async deleteSpace(): Promise<void> {
    const { space } = requireSession();
    await request('DELETE', `/api/space?confirm=${encodeURIComponent(space.id)}`);
    await clearLocal('me');
  },
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------------------------------------
// Engine lifecycle
// ---------------------------------------------------------------------------------------------------------

let engine: SyncEngine | null = null;
let engineName = '';
let engineKV: KV | null = null;
let engineWaiters: Array<() => void> = [];
const collSubs = new Map<string, Set<Listener>>();
const syncErrorSubs = new Set<(error: SyncError) => void>();

function emitColl(coll: string): void {
  const subs = collSubs.get(coll);
  if (subs) for (const fn of [...subs]) fn();
}

function reportSyncError(error: SyncError): void {
  if (!syncErrorSubs.size) console.warn('[sdk] a queued write was refused by the server and rolled back', error);
  for (const fn of [...syncErrorSubs]) {
    try {
      fn(error);
    } catch (err) {
      console.error(err);
    }
  }
}

/** Called for every queued write the server refuses after it was applied locally (it has been rolled back). */
export function onSyncError(cb: (error: SyncError) => void): () => void {
  syncErrorSubs.add(cb);
  return () => {
    syncErrorSubs.delete(cb);
  };
}

function stopEngine(): void {
  closeSocket(false);
  if (engine) {
    engine.dispose();
    engine = null;
    engineName = '';
    engineKV = null;
    for (const coll of collSubs.keys()) emitColl(coll);
  }
  setPartnerPresence(null);
  updateConnection();
}

/** A Worker deployed before the combined read existed answers it with 404: ask it collection by collection. */
let combinedReads = true;

async function askForDocs(queries: DocsQuery[]): Promise<DocsPage[]> {
  if (combinedReads) {
    try {
      return (await request<DocsAnswer>('POST', '/api/docs/query', { body: { q: queries } })).pages;
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 404) throw err;
      combinedReads = false;
    }
  }
  return Promise.all(
    queries.map(({ coll, since, cont }) =>
      request<DocsPage>('GET', `/api/docs?coll=${encodeURIComponent(coll)}&since=${since}${cont ? '&cont=1' : ''}`),
    ),
  );
}

/** One loader per engine: a request of the member who was here before never carries the next one's questions. */
function createEngineLoader(): (coll: string, since: number, cont: boolean) => Promise<DocsPage> {
  const load = createDocsLoader(askForDocs, { max: LIMITS.queries });
  return (coll, since, cont) => load(cont ? { coll, since, cont } : { coll, since });
}

function syncEngineToSession(): void {
  const { status, space, me } = sessionState;
  const name = status === 'ready' && space && me ? `otter-half.${space.id}.${me.id}` : '';
  if (name !== engineName) {
    stopEngine();
    if (name && me) {
      engineName = name;
      engineKV = openKV(name);
      engine = new SyncEngine({
        me: me.id,
        kv: engineKV,
        now,
        newId,
        isOpen: () => socketReady,
        isOffline: () => hasWindow && navigator.onLine === false,
        send: socketSend,
        fetchDocs: createEngineLoader(),
        emit: emitColl,
        onState: updateConnection,
        onSyncError: reportSyncError,
      });
      for (const coll of collSubs.keys()) emitColl(coll);
      connect();
    }
  }
  if (status !== 'loading') {
    const waiters = engineWaiters;
    engineWaiters = [];
    for (const fn of waiters) fn();
  }
}

/** Runs `fn` with the engine: at once when signed in, after the session has loaded otherwise. */
function withEngine<T>(fn: (e: SyncEngine) => Promise<T>): Promise<T> {
  if (engine) {
    try {
      return fn(engine);
    } catch (err) {
      return Promise.reject(err);
    }
  }
  if (sessionState.status !== 'loading') return Promise.reject(new ApiError('unauthorized', 'Not signed in', 401));
  return new Promise<void>((resolve) => engineWaiters.push(resolve)).then(() => {
    if (!engine) throw new ApiError('unauthorized', 'Not signed in', 401);
    return fn(engine);
  });
}

// ---------------------------------------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------------------------------------

const EMPTY_DOCS: Doc[] = [];
const UPDATE_RETRIES = 5;
const updateQueues = new Map<string, Promise<unknown>>();

/** Runs db.update calls on one document one after another: on this phone they never compete with each other. */
function inTurn<T>(key: string, run: () => Promise<T>): Promise<T> {
  const turn = (updateQueues.get(key) ?? Promise.resolve()).then(run, run);
  const settled = turn.then(
    () => undefined,
    () => undefined,
  );
  updateQueues.set(key, settled);
  void settled.then(() => {
    if (updateQueues.get(key) === settled) updateQueues.delete(key);
  });
  return turn;
}

/** JSON round trip: drops `undefined` fields, detaches the value from the caller, rejects what JSON cannot hold. */
function clean(value: unknown, what: string): Json {
  let text: string | undefined;
  try {
    text = JSON.stringify(value);
  } catch {
    text = undefined;
  }
  if (text === undefined) throw new ApiError('invalid', `${what} must be plain JSON data`);
  return JSON.parse(text) as Json;
}

function wire(op: BatchOp): { wire: WireOp; user: BatchOp } {
  let user: BatchOp;
  if (op.op === 'set') user = { ...op, data: clean(op.data, 'data') };
  else if (op.op === 'merge') user = { ...op, patch: clean(op.patch, 'patch') };
  else user = op;
  return { wire: toWireOp(user), user };
}

function write(ops: BatchOp[]): Promise<SyncEngine> {
  return withEngine(async (e) => {
    const prepared = ops.map(wire);
    await e.submit(prepared.map((p) => p.wire), prepared.map((p) => p.user));
    return e;
  });
}

function writeOne<T>(op: BatchOp): Promise<Doc<T>> {
  // the optimistic document exists as soon as submit() has run its synchronous part
  let optimistic: Doc<T> | undefined;
  return withEngine(async (e) => {
    const { wire: w, user } = wire(op);
    const done = e.submit([w], [user]);
    optimistic = e.get(op.coll, op.id) as Doc<T> | undefined;
    await done;
    return (e.get(op.coll, op.id) ?? optimistic) as Doc<T>;
  });
}

export const db = {
  /** Sync read from the local cache. */
  get<T = any>(coll: string, id: string): Doc<T> | undefined {
    return engine?.get(coll, id) as Doc<T> | undefined;
  },
  /** Sync read from the local cache, ordered by id. The array keeps its identity until the collection changes. */
  list<T = any>(coll: string): Doc<T>[] {
    return (engine?.list(coll) ?? EMPTY_DOCS) as Doc<T>[];
  },
  /** True until the collection's local cache has been read (milliseconds) — never waits for the network. */
  isLoading(coll: string): boolean {
    return engine ? engine.isLoading(coll) : sessionState.status === 'loading';
  },
  /** Makes sure a collection is loaded (cache, then server). Offline it resolves with what the cache has. */
  load(coll: string): Promise<void> {
    if (!isValidName(coll)) return Promise.reject(new ApiError('invalid', `Bad collection name "${coll}"`));
    return withEngine((e) => e.load(coll));
  },
  /**
   * Brings a collection up to date now. True: the cache holds everything the server had when it answered;
   * false: offline or failed. Rarely needed (changes arrive by themselves): for decisions that must not be
   * made from an outdated cache.
   */
  refresh(coll: string): Promise<boolean> {
    if (!isValidName(coll)) return Promise.reject(new ApiError('invalid', `Bad collection name "${coll}"`));
    return withEngine((e) => e.refreshNow(coll));
  },
  /** load + list */
  async fetch<T = any>(coll: string): Promise<Doc<T>[]> {
    await db.load(coll);
    return db.list<T>(coll);
  },
  /** Create or replace (last write wins). */
  set<T = any>(coll: string, id: string, data: T, opts?: WriteOpts): Promise<Doc<T>> {
    return writeOne<T>({ op: 'set', coll, id, data: data as Json, opts });
  },
  /** set with a fresh newId() */
  add<T = any>(coll: string, data: T, opts?: WriteOpts): Promise<Doc<T>> {
    return writeOne<T>({ op: 'set', coll, id: newId(), data: data as Json, opts });
  },
  /** JSON merge patch: null removes a key, arrays are replaced whole, nested objects merge; creates the doc if missing. */
  merge<T = any>(coll: string, id: string, patch: unknown, opts?: WriteOpts): Promise<Doc<T>> {
    return writeOne<T>({ op: 'merge', coll, id, patch: patch as Json, opts });
  },
  /** Atomic add on a numeric field ('score' or dotted 'a.b'); both partners' increments always both count. */
  inc<T = any>(coll: string, id: string, field: string, by: number): Promise<Doc<T>> {
    return writeOne<T>({ op: 'inc', coll, id, field, by });
  },
  async del(coll: string, id: string, opts?: WriteOpts): Promise<void> {
    await write([{ op: 'del', coll, id, opts }]);
  },
  /** Makes my private (or sealed) doc visible to my partner. One-way. Needs the server. */
  reveal<T = any>(coll: string, id: string): Promise<Doc<T>> {
    return withEngine(async (e) => {
      await e.submit([{ op: 'reveal', coll, id }], null);
      const doc = e.get(coll, id);
      if (!doc) throw new ApiError('not_found', 'There is no such document to reveal');
      return doc as Doc<T>;
    });
  },
  /**
   * Read → fn → compare-and-set, retried on conflict (up to 5 times). Return undefined from `fn` to change
   * nothing, null to delete the document. Needs the server: rejects with OfflineError when it cannot be reached.
   */
  update<T = any>(
    coll: string,
    id: string,
    fn: (cur: T | undefined) => T | null | undefined,
    opts?: WriteOpts,
  ): Promise<Doc<T> | undefined> {
    return withEngine((e) => inTurn(`${engineName}\n${coll}\n${id}`, async () => {
      await e.load(coll);
      for (let attempt = 0; ; attempt++) {
        // never compute from a value that is only optimistic: a refused write would sneak into this one
        do await e.settled(coll, id);
        while (e.busy(coll, id));
        const cur = e.get(coll, id);
        if (cur?.locked) throw new ApiError('forbidden', 'This document is still sealed by your partner');
        const next = fn(cur ? (cloneJson(cur.data as Json) as T) : undefined);
        let op: BatchOp;
        if (next === undefined) return cur as Doc<T> | undefined; // nothing returned: nothing changes
        if (next === null) {
          if (!cur) return undefined;
          op = { op: 'del', coll, id, opts: { ifRev: cur.rev } };
        } else {
          op = { op: 'set', coll, id, data: next as Json, opts: { private: opts?.private, sealed: opts?.sealed, ifRev: cur?.rev ?? 0 } };
        }
        try {
          const { wire: w, user } = wire(op);
          await e.submit([w], [user]);
          return e.get(coll, id) as Doc<T> | undefined;
        } catch (err) {
          if (!(err instanceof ConflictError) || attempt >= UPDATE_RETRIES) throw err;
          // the refusal carried the current version: step aside for a moment, read it again and retry
          await delay((attempt + 1) * (20 + Math.random() * 60));
        }
      }
    }));
  },
  /** Applied together on the server, all or nothing (≤ 100 ops). With any `ifRev` it needs the server. */
  async batch(ops: BatchOp[]): Promise<void> {
    if (!ops.length) return;
    await write(ops);
  },
  /** Local change listener for one collection (the hooks use this). */
  subscribe(coll: string, cb: () => void): () => void {
    let subs = collSubs.get(coll);
    if (!subs) collSubs.set(coll, (subs = new Set()));
    subs.add(cb);
    return () => {
      subs.delete(cb);
      if (!subs.size) collSubs.delete(coll);
    };
  },
  /** Resolves when every queued write has been confirmed by the server. */
  flush(): Promise<void> {
    return engine ? engine.flush() : Promise.resolve();
  },
};

// ---------------------------------------------------------------------------------------------------------
// Connection state
// ---------------------------------------------------------------------------------------------------------

const connectionSubs = new Set<Listener>();

const report = createConnectionReport(
  () => ({
    online: socketReady,
    refreshing: engine?.refreshing() ?? false,
    pendingWrites: engine?.pendingWrites() ?? 0,
    oldestWrite: engine?.oldestWrite() ?? null,
  }),
  () => {
    for (const fn of [...connectionSubs]) fn();
  },
);

function updateConnection(): void {
  report.update();
}

export const connection = {
  get: (): ConnectionState => report.get(),
  subscribe(cb: Listener): () => void {
    connectionSubs.add(cb);
    return () => {
      connectionSubs.delete(cb);
    };
  },
  /**
   * Asks the server for its time now and corrects now() with it. Resolves with the server's time, or null when it
   * cannot be reached. The SDK does this by itself on every connection, when the app comes back to the foreground and
   * when the phone's clock jumps; call it only before a decision that a wrong clock must not make (opening a letter).
   */
  syncClock,
};

// ---------------------------------------------------------------------------------------------------------
// Presence
// ---------------------------------------------------------------------------------------------------------

const NO_PRESENCE: Presence = { online: false, at: null, lastSeen: null, state: {} };
let partnerPresence: Presence = NO_PRESENCE;
const presenceSubs = new Set<Listener>();
let myState: Record<string, Json> = {};
let myRoute: string | null = null; // nothing is said about the place until somebody names it (setPresenceRoute)
let sentRoute: string | null | undefined;
let clockTimer: ReturnType<typeof setInterval> | null = null;

function setPartnerPresence(p: WirePresence | null): void {
  const next: Presence = p
    ? { online: p.online, at: p.online ? p.at : null, lastSeen: p.lastSeen, state: p.online ? p.state : {} }
    : partnerPresence.lastSeen === null
      ? NO_PRESENCE
      : { online: false, at: null, lastSeen: partnerPresence.lastSeen, state: {} };
  const cur = partnerPresence;
  // while the partner is online `lastSeen` only says "just now": it is not a change of its own
  const seen = next.online && cur.online ? cur.lastSeen : next.lastSeen;
  if (equalJson({ ...next, lastSeen: seen }, { ...cur })) return;
  partnerPresence = next;
  for (const fn of [...presenceSubs]) fn();
}

/** The partner's presence outside React; the same values as usePresence(). */
export const presence = {
  get: (): Presence => partnerPresence,
  subscribe(cb: Listener): () => void {
    presenceSubs.add(cb);
    return () => {
      presenceSubs.delete(cb);
    };
  },
};

const presenceAreas = new Map<string, string>(); // route prefix → what the partner is told instead

function currentRoute(): string | null {
  if (myRoute === null) return null;
  for (const [prefix, label] of presenceAreas) if (myRoute.startsWith(prefix)) return label;
  return myRoute;
}

function sendPresence(force: boolean): void {
  if (!socketReady) return;
  const at = currentRoute();
  if (!force && at === sentRoute) return;
  sentRoute = at;
  socketSend({ t: 'presence', at, state: myState });
}

/**
 * Publishes small ephemeral state to the partner (shown in their usePresence().state). Keys merge into what
 * you published before; a key set to null is removed. Everything is cleared when you disconnect. ≤ 1 KB.
 */
export function setPresence(state: Record<string, Json>): void {
  const next: Record<string, Json> = { ...myState };
  for (const [key, value] of Object.entries(state)) {
    if (value === null || value === undefined) delete next[key];
    else next[key] = value;
  }
  if (byteLength(JSON.stringify(next)) > LIMITS.presenceBytes) {
    console.error('[sdk] setPresence: state is larger than 1 KB — ignored');
    return;
  }
  if (JSON.stringify(next) === JSON.stringify(myState)) return;
  myState = next;
  sendPresence(true);
}

/**
 * Tells the partner where in the app you are (usePresence().at); null says nothing, as before the first call. The shell
 * does this. The SDK never reads the address itself: on a cold start that would send a private route before the shell
 * and the presence areas have loaded.
 */
export function setPresenceRoute(route: string | null): void {
  myRoute = route === null ? null : route.slice(0, LIMITS.routeLength);
  sendPresence(false);
}

/**
 * Publishes `label` instead of the exact route for every route that starts with one of `prefixes`: the exact
 * route then never leaves this phone. Call it at module level, as early as possible.
 */
export function setPresenceArea(prefixes: string[], label: string): void {
  for (const prefix of prefixes) presenceAreas.set(prefix, label.slice(0, LIMITS.routeLength));
  sendPresence(false);
}

// ---------------------------------------------------------------------------------------------------------
// Channels
// ---------------------------------------------------------------------------------------------------------

const channelSubs = new Map<string, Set<(msg: any, from: string) => void>>();

/** An ephemeral, best-effort channel between the two phones. Nothing is stored. */
export function channel<T = Json>(name: string): Channel<T> {
  if (!isValidName(name)) throw new ApiError('invalid', `Bad channel name "${name}"`);
  return {
    send(msg: T): void {
      if (!socketReady) return; // best effort: dropped while offline
      const text = JSON.stringify(msg);
      if (text === undefined) return;
      if (byteLength(text) > LIMITS.channelBytes) {
        console.error(`[sdk] channel "${name}": message larger than 16 KB — dropped`);
        return;
      }
      socketSend({ t: 'msg', ch: name, d: JSON.parse(text) as Json });
    },
    on(cb: (msg: T, fromMemberId: string) => void): () => void {
      let subs = channelSubs.get(name);
      if (!subs) channelSubs.set(name, (subs = new Set()));
      subs.add(cb);
      return () => {
        subs.delete(cb);
        if (!subs.size) channelSubs.delete(name);
      };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------
// The realtime socket
// ---------------------------------------------------------------------------------------------------------

const PING_EVERY = 25_000;
const PONG_WITHIN = 10_000;
const CONNECT_WITHIN = 12_000;
const MAX_BACKOFF = 15_000;

let socket: WebSocket | null = null;
let socketReady = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;
let connectTimer: ReturnType<typeof setTimeout> | null = null;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let pongTimer: ReturnType<typeof setTimeout> | null = null;

function socketSend(msg: ClientMsg): boolean {
  if (!socket || !socketReady || socket.readyState !== 1) return false;
  try {
    socket.send(JSON.stringify(msg));
    return true;
  } catch {
    return false;
  }
}

let foreground: boolean | null = null;

/** Tells the server, and only the server, whether someone is looking at the app. Called by meta-push. */
export function setForeground(on: boolean): void {
  foreground = on;
  socketSend({ t: 'fg', on });
}

function ping(within: number): void {
  if (!socket || !socketReady) return;
  if (socket.readyState !== 1) {
    closeSocket(true); // closing already: its close event may take a while
    return;
  }
  try {
    socket.send('ping');
  } catch {
    closeSocket(true);
    return;
  }
  if (pongTimer) clearTimeout(pongTimer);
  pongTimer = setTimeout(() => closeSocket(true), within); // no answer: the connection is dead
}

function connect(): void {
  if (!hasWindow || socket || !engine || sessionState.status !== 'ready') return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (navigator.onLine === false) return; // the 'online' event reconnects
  const token = getToken();
  if (!token) return;
  const forEngine = engine;
  const since = forEngine.connectSince();
  let sock: WebSocket;
  try {
    sock = new WebSocket(`${socketBase()}/api/ws?token=${encodeURIComponent(token)}${since === null ? '' : `&since=${since}`}`);
  } catch {
    scheduleReconnect();
    return;
  }
  socket = sock;
  connectTimer = setTimeout(() => {
    if (socket === sock && !socketReady) closeSocket(true); // a connection attempt can hang on a bad network
  }, CONNECT_WITHIN);
  sock.onmessage = (event: MessageEvent) => {
    if (socket !== sock || engine !== forEngine) return;
    if (event.data === 'pong') {
      if (pongTimer) clearTimeout(pongTimer);
      pongTimer = null;
      return;
    }
    if (typeof event.data !== 'string') return;
    let msg: ServerMsg;
    try {
      msg = JSON.parse(event.data) as ServerMsg;
    } catch {
      return;
    }
    onServerMessage(msg, since, forEngine);
  };
  sock.onclose = () => {
    if (socket === sock) closeSocket(true);
  };
  sock.onerror = () => {
    // a close event follows
  };
}

function onServerMessage(msg: ServerMsg, since: number | null, e: SyncEngine): void {
  switch (msg.t) {
    case 'ready': {
      socketReady = true;
      reconnectAttempt = 0;
      if (clockRtt === Infinity) clockOffset = msg.now - Date.now(); // rough until /api/time answers
      const me = sessionState.me?.id;
      const other = msg.presence.find((p) => p.member !== me) ?? null;
      setPartnerPresence(other ?? null);
      sentRoute = undefined;
      sendPresence(true);
      if (foreground !== null) socketSend({ t: 'fg', on: foreground });
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => ping(PONG_WITHIN), PING_EVERY);
      if (clockTimer) clearInterval(clockTimer);
      clockTimer = setInterval(watchClock, 1_000);
      e.handleReady(msg.seq, msg.resync, since);
      updateConnection();
      void syncClock();
      return;
    }
    case 'changes':
      e.handleChanges(msg.seq, msg.docs);
      return;
    case 'ack':
      e.handleAck(msg.id, msg.result);
      return;
    case 'presence':
      if (msg.presence.member !== sessionState.me?.id) setPartnerPresence(msg.presence);
      return;
    case 'msg': {
      const subs = channelSubs.get(msg.ch);
      if (subs) {
        for (const fn of [...subs]) {
          try {
            fn(msg.d, msg.from);
          } catch (err) {
            console.error(err);
          }
        }
      }
      return;
    }
    case 'space':
    case 'gone':
      void refreshSession();
      return;
    case 'error':
      console.warn('[sdk] the server refused a realtime message:', msg.error.message);
      return;
  }
}

/** Drops the socket now (without waiting for a close handshake) and optionally schedules a reconnect. */
function closeSocket(reconnect: boolean): void {
  const sock = socket;
  socket = null;
  const wasReady = socketReady;
  socketReady = false;
  if (connectTimer) clearTimeout(connectTimer);
  connectTimer = null;
  if (pingTimer) clearInterval(pingTimer);
  if (pongTimer) clearTimeout(pongTimer);
  if (clockTimer) clearInterval(clockTimer);
  pingTimer = pongTimer = clockTimer = null;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  if (sock) {
    sock.onmessage = sock.onclose = sock.onerror = null;
    try {
      sock.close();
    } catch {
      // already closed
    }
    engine?.handleClose();
    if (wasReady) setPartnerPresence(null);
    updateConnection();
  }
  if (reconnect) scheduleReconnect();
}

function scheduleReconnect(): void {
  if (reconnectTimer || !engine) return;
  const base = Math.min(MAX_BACKOFF, 500 * 2 ** Math.min(reconnectAttempt, 6));
  reconnectAttempt++;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, base * (0.6 + Math.random() * 0.4));
  // a socket that keeps failing may mean this device was signed out: ask the API (which can say 401)
  if (reconnectAttempt >= 2 && Date.now() - lastSessionCheck > 30_000 && navigator.onLine !== false) void refreshSession();
}

// ---------------------------------------------------------------------------------------------------------
// Start-up
// ---------------------------------------------------------------------------------------------------------

function boot(): void {
  consumeDevToken();
  try {
    const savedOffset = Number(storageOf('local')?.getItem(K_CLOCK));
    if (Number.isFinite(savedOffset)) clockOffset = savedOffset;
  } catch {
    // ignore
  }
  if (!getToken()) {
    setSessionState(signedOut());
  } else {
    // show the cached session at once (works offline), then confirm it with the server
    let restored = false;
    try {
      const cached = JSON.parse(readItem(K_SESSION) ?? 'null') as { space?: Space; me?: string; recoveryKey?: boolean } | null;
      if (cached?.space && cached.me && Array.isArray(cached.space.members)) {
        restored = applySession(cached.space, cached.me, cached.recoveryKey).status === 'ready';
      }
    } catch {
      restored = false;
    }
    if (!restored) setSessionState({ status: 'loading', space: null, me: null, partner: null });
    void refreshSession();
  }

  window.addEventListener('online', () => {
    reconnectAttempt = 0;
    if (sessionState.status === 'loading') void refreshSession();
    connect();
  });
  window.addEventListener('offline', () => closeSocket(false));
  // another tab signed in or out: follow it (a dev tab has its own sign-in)
  window.addEventListener('storage', (event) => {
    if (!tabScoped && event.key === K_TOKEN) {
      memoryToken = null;
      void refreshSession();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (socket && socketReady) {
      ping(5_000);
      void syncClock(); // the clock may have been changed in the phone's settings; a new connection asks by itself
    } else {
      reconnectAttempt = 0;
      connect();
    }
  });
}

if (hasWindow) boot();
