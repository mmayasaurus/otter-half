// Wire protocol and pure document logic shared by the browser SDK and the Worker (worker/src imports this
// file). Keep it free of DOM, React, Vite and Workers APIs: plain TypeScript only.

import type { Json } from './types';

// ---------------------------------------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------------------------------------

export const LIMITS = {
  /** max UTF-8 bytes of one document's JSON */
  docBytes: 64 * 1024,
  /** max length of collection names, document ids, channel names and seal keys */
  nameLength: 80,
  /** max operations in one batch */
  batchOps: 100,
  /** max UTF-8 bytes of one whole batch request */
  batchBytes: 1024 * 1024,
  /** max UTF-8 bytes of one channel message payload */
  channelBytes: 16 * 1024,
  /** max UTF-8 bytes of a presence state object */
  presenceBytes: 1024,
  /** max length of a presence route */
  routeLength: 200,
  /** max bytes of an uploaded image */
  blobBytes: 1_500_000,
  /** max nesting depth of document JSON */
  depth: 32,
  /** max collections asked for in one read request */
  queries: 200,
} as const;

const NAME_RE = /^[A-Za-z0-9._-]{1,80}$/;

/** Collection names, document ids, channel names and seal keys: 1–80 chars of [A-Za-z0-9._-]. */
export function isValidName(value: unknown): value is string {
  return typeof value === 'string' && NAME_RE.test(value);
}

/** Blob ids are capabilities: exactly 32 chars of [A-Za-z0-9] (≈190 bits when random). */
export function isValidBlobId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9]{32}$/.test(value);
}

// ---------------------------------------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------------------------------------

/** A document as one member is allowed to see it. */
export interface WireDoc {
  coll: string;
  id: string;
  /** null for tombstones and for locked (sealed, not yours) documents */
  data: Json;
  rev: number;
  /** per-Raft change counter; every change to any document gets a new, larger seq */
  seq: number;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
  private: boolean;
  locked: boolean;
  /** tombstone: the document was deleted */
  deleted: boolean;
}

export type WireOp =
  | { op: 'set'; coll: string; id: string; data: Json; ifRev?: number; private?: boolean; sealed?: string }
  | { op: 'merge'; coll: string; id: string; patch: Json; ifRev?: number; private?: boolean; sealed?: string }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; ifRev?: number }
  | { op: 'reveal'; coll: string; id: string };

/** One atomic write: all ops apply or none. `id` makes retries idempotent. */
export interface WireBatch {
  id: string;
  ops: WireOp[];
}

export type ErrorCode =
  | 'conflict' // ifRev did not match
  | 'forbidden' // the document belongs to the other member (private or still sealed)
  | 'invalid' // malformed request or operation
  | 'too_large' // a size limit was exceeded
  | 'not_found'
  | 'unauthorized'
  | 'rate_limited'
  | 'raft_full'
  | 'bad_code'
  | 'internal';

export interface WireError {
  code: ErrorCode;
  message: string;
  /** index of the failing op in the batch, when the error belongs to one op */
  index?: number;
}

export type BatchResult =
  | { ok: true; seq: number; docs: WireDoc[] }
  | { ok: false; error: WireError; /** current versions of the docs the failing op touched */ docs?: WireDoc[] };

export interface DocsPage {
  /** the Raft's seq at the time of the read: the collection is complete up to here (when `more` is false) */
  seq: number;
  /** true: the cache is too old for a delta — drop what you have for this collection and use `docs` */
  reset: boolean;
  /** true: this page is not the last one — ask again with `since` set to this page's `seq` */
  more: boolean;
  docs: WireDoc[];
}

/** One collection of a combined read (POST /api/docs/query). */
export interface DocsQuery {
  coll: string;
  /** everything after this seq; 0 = the whole collection */
  since: number;
  /** a follow-up page of a read that is already in progress */
  cont?: boolean;
}

/** Answers the first queries, in order. Fewer pages than queries: the answer got long, ask again for the rest. */
export interface DocsAnswer {
  pages: DocsPage[];
}

export interface WirePresence {
  member: string;
  online: boolean;
  at: string | null;
  lastSeen: number | null;
  state: Record<string, Json>;
}

/** Server → client WebSocket messages (JSON text frames; the literal frame 'pong' answers 'ping'). */
export type ServerMsg =
  | { t: 'ready'; seq: number; now: number; member: string; presence: WirePresence[]; resync: boolean }
  | { t: 'changes'; seq: number; docs: WireDoc[] }
  | { t: 'ack'; id: string; result: BatchResult }
  | { t: 'presence'; presence: WirePresence }
  | { t: 'msg'; ch: string; from: string; d: Json }
  | { t: 'space' } // members or Raft details changed: re-read /api/me
  | { t: 'gone' } // the Raft was deleted or this device was signed out
  | { t: 'error'; error: WireError };

/** Client → server WebSocket messages (JSON text frames; the literal frame 'ping' is answered with 'pong'). */
export type ClientMsg =
  | { t: 'batch'; id: string; ops: WireOp[] }
  | { t: 'presence'; at?: string | null; state?: Record<string, Json> }
  | { t: 'fg'; on: boolean } // someone is looking at the app: kept on the server for web push, never told to the partner
  | { t: 'msg'; ch: string; d: Json };

// ---------------------------------------------------------------------------------------------------------
// JSON helpers
// ---------------------------------------------------------------------------------------------------------

export function isPlainObject(value: unknown): value is { [key: string]: Json } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const encoder = new TextEncoder();

/** UTF-8 byte length of a string. */
export function byteLength(text: string): number {
  return encoder.encode(text).length;
}

/**
 * True when `value` is plain JSON: null, booleans, finite numbers, strings, arrays and plain objects,
 * nested at most LIMITS.depth deep, with no `__proto__` keys.
 */
export function isJson(value: unknown, depth = 0): value is Json {
  if (value === null) return true;
  switch (typeof value) {
    case 'boolean':
    case 'string':
      return true;
    case 'number':
      return Number.isFinite(value);
    case 'object': {
      if (depth >= LIMITS.depth) return false;
      if (Array.isArray(value)) {
        for (const item of value) if (!isJson(item, depth + 1)) return false;
        return true;
      }
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) return false;
      for (const key of Object.keys(value as object)) {
        if (key === '__proto__') return false;
        if (!isJson((value as Record<string, unknown>)[key], depth + 1)) return false;
      }
      return true;
    }
    default:
      return false;
  }
}

function clone<T extends Json>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => clone(item)) as T;
  if (isPlainObject(value)) {
    const out: { [key: string]: Json } = {};
    for (const key of Object.keys(value)) out[key] = clone(value[key] as Json);
    return out as T;
  }
  return value;
}

/** Deep copy of a JSON value. */
export const cloneJson = clone;

/** Do two JSON values say the same? The order of keys does not matter. */
export function equalJson(a: Json | undefined, b: Json | undefined): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => equalJson(item, b[i]));
  }
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && equalJson(a[key], b[key]));
}

/**
 * JSON merge patch (RFC 7386). Keys set to null are removed, arrays and scalars are replaced whole, nested
 * objects merge. A non-object patch replaces the target. Never mutates its arguments.
 */
export function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isPlainObject(patch)) return clone(patch);
  const out: { [key: string]: Json } = {};
  if (isPlainObject(target)) for (const key of Object.keys(target)) out[key] = target[key] as Json;
  for (const key of Object.keys(patch)) {
    const value = patch[key] as Json;
    if (value === null) delete out[key];
    else out[key] = mergePatch(own(out, key), value);
  }
  // untouched branches are shared with `target`; callers treat document data as immutable
  return out;
}

export class OpError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'OpError';
    this.code = code;
  }
}

/** An own property only: a field called 'constructor' must not find Object.prototype's. */
function own(node: { [key: string]: Json }, key: string): Json | undefined {
  return Object.hasOwn(node, key) ? node[key] : undefined;
}

/** A numeric field path: 'score' or dotted 'a.b.c'. Each segment 1–80 chars, no empty segments. */
export function parseFieldPath(field: unknown): string[] {
  if (typeof field !== 'string' || field.length === 0 || field.length > 200) {
    throw new OpError('invalid', 'inc: field must be a non-empty string');
  }
  const parts = field.split('.');
  for (const part of parts) {
    if (part.length === 0 || part === '__proto__') {
      throw new OpError('invalid', `inc: bad field path "${field}"`);
    }
  }
  return parts;
}

/**
 * Atomic add on a numeric field. A missing document or field counts as 0 and missing parent objects are
 * created. Throws OpError('invalid') when the document or a parent is not an object, or the field holds a
 * non-number. Never mutates its arguments.
 */
export function incPath(target: Json | undefined, field: string, by: number): Json {
  if (typeof by !== 'number' || !Number.isFinite(by)) throw new OpError('invalid', 'inc: by must be a finite number');
  const parts = parseFieldPath(field);
  if (target !== undefined && target !== null && !isPlainObject(target)) {
    throw new OpError('invalid', 'inc: the document is not an object');
  }
  const root: { [key: string]: Json } = isPlainObject(target) ? { ...target } : {};
  let node = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    const child = own(node, key);
    if (child === undefined || child === null) node[key] = {};
    else if (isPlainObject(child)) node[key] = { ...child };
    else throw new OpError('invalid', `inc: "${parts.slice(0, i + 1).join('.')}" is not an object`);
    node = node[key] as { [key: string]: Json };
  }
  const last = parts[parts.length - 1]!;
  const current = own(node, last);
  if (current !== undefined && current !== null && typeof current !== 'number') {
    throw new OpError('invalid', `inc: "${field}" is not a number`);
  }
  const next = (typeof current === 'number' ? current : 0) + by;
  if (!Number.isFinite(next)) throw new OpError('invalid', 'inc: result is not a finite number');
  node[last] = next;
  return root;
}

// ---------------------------------------------------------------------------------------------------------
// Operation validation (the same checks run on the phone before queueing and on the server before applying)
// ---------------------------------------------------------------------------------------------------------

function checkRev(value: unknown, what: string): void {
  if (value === undefined) return;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new OpError('invalid', `${what}: ifRev must be a non-negative integer`);
  }
}

function checkData(value: unknown, what: string): void {
  if (value === undefined || !isJson(value)) throw new OpError('invalid', `${what}: data must be plain JSON`);
}

/** Throws OpError when `data` is larger than the document limit. Returns the serialized JSON. */
export function checkDocSize(data: Json): string {
  const text = JSON.stringify(data);
  if (text.length > LIMITS.docBytes || byteLength(text) > LIMITS.docBytes) {
    throw new OpError('too_large', `A document can hold at most ${LIMITS.docBytes / 1024} KB of JSON`);
  }
  return text;
}

/** Validates the shape of one operation (names, types, sizes). Throws OpError. */
export function validateOp(op: unknown): asserts op is WireOp {
  if (!isPlainObject(op as Json)) throw new OpError('invalid', 'operation must be an object');
  const o = op as Record<string, unknown>;
  const kind = o.op;
  if (kind !== 'set' && kind !== 'merge' && kind !== 'inc' && kind !== 'del' && kind !== 'reveal') {
    throw new OpError('invalid', `unknown operation "${String(kind)}"`);
  }
  if (!isValidName(o.coll)) throw new OpError('invalid', `${kind}: bad collection name`);
  if (!isValidName(o.id)) throw new OpError('invalid', `${kind}: bad document id`);
  if (kind === 'set' || kind === 'merge') {
    checkData(kind === 'set' ? o.data : o.patch, kind);
    checkDocSize((kind === 'set' ? o.data : o.patch) as Json);
    checkRev(o.ifRev, kind);
    if (o.private !== undefined && typeof o.private !== 'boolean') {
      throw new OpError('invalid', `${kind}: private must be a boolean`);
    }
    if (o.sealed !== undefined && !isValidName(o.sealed)) throw new OpError('invalid', `${kind}: bad seal key`);
  } else if (kind === 'inc') {
    parseFieldPath(o.field);
    if (typeof o.by !== 'number' || !Number.isFinite(o.by)) {
      throw new OpError('invalid', 'inc: by must be a finite number');
    }
  } else if (kind === 'del') {
    checkRev(o.ifRev, kind);
  }
}

/** Validates a combined read. Throws OpError. */
export function validateQueries(value: unknown): asserts value is DocsQuery[] {
  if (!Array.isArray(value) || value.length === 0) throw new OpError('invalid', 'q must be a non-empty array');
  if (value.length > LIMITS.queries) throw new OpError('too_large', `Ask for at most ${LIMITS.queries} collections at once`);
  for (const q of value) {
    if (!isPlainObject(q as Json)) throw new OpError('invalid', 'q: every entry must be an object');
    const { coll, since, cont } = q as Record<string, unknown>;
    if (!isValidName(coll)) throw new OpError('invalid', 'q: bad collection name');
    if (typeof since !== 'number' || !Number.isSafeInteger(since) || since < 0) throw new OpError('invalid', 'q: since must be a non-negative integer');
    if (cont !== undefined && typeof cont !== 'boolean') throw new OpError('invalid', 'q: cont must be a boolean');
  }
}

/** Validates a whole batch (id, op count, each op). Throws OpError with `index` information in the message. */
export function validateBatch(batch: unknown): asserts batch is WireBatch {
  if (!isPlainObject(batch as Json)) throw new OpError('invalid', 'batch must be an object');
  const b = batch as Record<string, unknown>;
  if (!isValidName(b.id)) throw new OpError('invalid', 'batch: bad id');
  if (!Array.isArray(b.ops) || b.ops.length === 0) throw new OpError('invalid', 'batch: ops must be a non-empty array');
  if (b.ops.length > LIMITS.batchOps) {
    throw new OpError('too_large', `A batch can hold at most ${LIMITS.batchOps} operations`);
  }
  for (const op of b.ops) validateOp(op);
}

/** True when the batch needs a server answer before it counts (it carries a compare-and-set or a reveal). */
export function needsServer(ops: readonly WireOp[]): boolean {
  return ops.some((op) => op.op === 'reveal' || ('ifRev' in op && op.ifRev !== undefined));
}

/**
 * The new document data after applying a data operation to the current data (undefined = no document).
 * Returns undefined for a delete. Throws OpError for invalid increments and oversized results.
 */
export function applyData(current: Json | undefined, op: WireOp): Json | undefined {
  switch (op.op) {
    case 'set':
      return op.data;
    case 'merge': {
      const next = mergePatch(current, op.patch);
      checkDocSize(next);
      return next;
    }
    case 'inc': {
      const next = incPath(current, op.field, op.by);
      checkDocSize(next);
      return next;
    }
    case 'del':
      return undefined;
    case 'reveal':
      return current;
  }
}
