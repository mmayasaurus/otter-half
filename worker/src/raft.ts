// RaftRoom — one Durable Object per Raft. It is the single writer for that Raft's documents: it applies
// operations in order, assigns the per-Raft `seq` and per-document `rev`, enforces compare-and-set,
// privacy and sealing, keeps tombstones, and fans changes, presence and channel messages out over
// hibernatable WebSockets.
//
// Trust boundary: only the Worker in ./index.ts can reach this object, and it authenticates the device
// token first. Every method therefore receives the *already authenticated* member id.

import { DurableObject } from 'cloudflare:workers';
import {
  LIMITS, OpError, applyData, byteLength, isJson, isPlainObject, isValidName, validateBatch,
  type BatchResult, type ClientMsg, type DocsAnswer, type DocsPage, type DocsQuery, type ErrorCode, type ServerMsg, type WireDoc, type WireError,
  type WireOp, type WirePresence,
} from '../../src/core/sdk/protocol';
import type { Json } from '../../src/core/sdk/types';
import { isFreshForeground, readVapid, type PushDispatcher } from '../../src/kits/meta-push/server';
import type { AppEnv } from './env';
import { pushDispatcher, type PushRaft } from './push';

const VIS_SHARED = 0;
const VIS_PRIVATE = 1;
const VIS_SEALED = 2;
/** private, under an id the other member has seen before (deleted, then re-created): they get a tombstone */
const VIS_PRIVATE_KNOWN = 3;

const DAY = 86_400_000;
const TOMBSTONE_TTL = 90 * DAY; // tombstones older than this are pruned (older caches get a reset)
const APPLIED_TTL = 45 * DAY; // how long write ids are remembered for idempotent retries
const SWEEP_EVERY = 45_000; // presence sweep while sockets are connected
const STALE_AFTER = 75_000; // a socket that has not pinged for this long is treated as gone
const PAGE_DOCS = 500; // max documents per read page / change frame
const PAGE_BYTES = 1_000_000; // soft cap on the JSON size of one page / frame
const RAFT_BYTES = 256 * 1024 * 1024; // everything one Raft may store: far above real use, a stop for abuse
const BACKLOG_BYTES = 4_000_000;
const BACKLOG_MAX = 2_000; // larger gaps are resynced over HTTP instead of replayed on the socket

type Row = {
  coll: string;
  id: string;
  data: string | null;
  rev: number;
  seq: number;
  created_at: number;
  created_by: string;
  updated_at: number;
  updated_by: string;
  vis: number;
  seal: string | null;
  deleted: number;
};

interface Attachment {
  /** member id */
  m: string;
  /** device id (hash of the device token) */
  d: string;
  /** current route */
  at: string | null;
  /** presence state */
  st: Record<string, Json>;
  /** connected at */
  t: number;
  /** last presence update */
  u: number;
  /** looking at the app right now, and when it last said so (never shown to the partner) */
  fg?: boolean;
  fgAt?: number;
  /** swept as stale: ignore for presence */
  dead?: boolean;
}

class Rejection extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly index: number,
    readonly key?: { coll: string; id: string },
  ) {
    super(message);
  }
}

/** A document as `member` may see it, or null when it is invisible to them. */
export function viewRow(row: Row, member: string): WireDoc | null {
  const mine = row.created_by === member;
  const base = {
    coll: row.coll,
    id: row.id,
    rev: row.rev,
    seq: row.seq,
    createdAt: row.created_at,
    createdBy: row.created_by,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
  if (row.deleted) {
    // the other member never knew a private document existed, so they do not get its tombstone either
    if (row.vis === VIS_PRIVATE && !mine) return null;
    return { ...base, data: null, private: false, locked: false, deleted: true };
  }
  if (row.vis === VIS_SHARED) {
    return { ...base, data: JSON.parse(row.data ?? 'null') as Json, private: false, locked: false, deleted: false };
  }
  if (mine) {
    return { ...base, data: JSON.parse(row.data ?? 'null') as Json, private: true, locked: false, deleted: false };
  }
  if (row.vis === VIS_PRIVATE) return null;
  if (row.vis === VIS_PRIVATE_KNOWN) {
    // all they may learn is that the document they once saw is gone — not who re-created it, or when
    return { ...base, createdAt: 0, updatedAt: 0, updatedBy: row.created_by, data: null, private: false, locked: false, deleted: true };
  }
  // sealed and not mine: a locked stub — existence and author only
  return { ...base, data: null, private: true, locked: true, deleted: false };
}

export class RaftRoom extends DurableObject<AppEnv> {
  private seq = 0;
  private tombFloor = 0;
  private lastPrune = 0;
  private schemaReady = false;
  private push: PushDispatcher | null = null;
  private pushRaft: PushRaft | null = null;
  /** counts how often this object was emptied: work that began before must not go on after */
  private life = 0;
  private arming: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: AppEnv) {
    super(ctx, env);
    // 'ping' → 'pong' without waking a hibernating object
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    void this.ctx.blockConcurrencyWhile(async () => {
      this.ensureSchema();
      const raft = await this.ctx.storage.get<PushRaft>('push');
      if (raft) await this.startPush(raft).catch(pushProblem);
    });
  }

  // -------------------------------------------------------------------------------------------------------
  // Storage
  // -------------------------------------------------------------------------------------------------------

  private get sql(): SqlStorage {
    return this.ctx.storage.sql;
  }

  private ensureSchema(): void {
    if (this.schemaReady) return;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS docs (
        coll       TEXT NOT NULL,
        id         TEXT NOT NULL,
        data       TEXT,
        rev        INTEGER NOT NULL,
        seq        INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        created_by TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        updated_by TEXT NOT NULL,
        vis        INTEGER NOT NULL DEFAULT 0,
        seal       TEXT,
        deleted    INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (coll, id)
      ) WITHOUT ROWID;
      CREATE UNIQUE INDEX IF NOT EXISTS docs_seq ON docs (seq);
      CREATE INDEX IF NOT EXISTS docs_coll_seq ON docs (coll, seq);
      CREATE INDEX IF NOT EXISTS docs_seal ON docs (coll, seal) WHERE seal IS NOT NULL;
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS applied (mid TEXT PRIMARY KEY, seq INTEGER NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS applied_at ON applied (at);
    `);
    this.seq = this.getMeta('seq');
    this.tombFloor = this.getMeta('tombFloor');
    this.lastPrune = this.getMeta('lastPrune');
    this.schemaReady = true;
  }

  private getMeta(key: string): number {
    const row = this.sql.exec<{ v: number }>('SELECT v FROM meta WHERE k = ?', key).toArray()[0];
    return row ? Number(row.v) : 0;
  }

  private setMeta(key: string, value: number): void {
    this.sql.exec('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', key, value);
  }

  private loadRow(coll: string, id: string): Row | undefined {
    return this.sql.exec<Row>('SELECT * FROM docs WHERE coll = ? AND id = ?', coll, id).toArray()[0];
  }

  private saveRow(row: Row): void {
    this.sql.exec(
      `INSERT INTO docs (coll, id, data, rev, seq, created_at, created_by, updated_at, updated_by, vis, seal, deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (coll, id) DO UPDATE SET
         data = excluded.data, rev = excluded.rev, seq = excluded.seq, created_at = excluded.created_at,
         created_by = excluded.created_by, updated_at = excluded.updated_at, updated_by = excluded.updated_by,
         vis = excluded.vis, seal = excluded.seal, deleted = excluded.deleted`,
      row.coll, row.id, row.data, row.rev, row.seq, row.created_at, row.created_by, row.updated_at,
      row.updated_by, row.vis, row.seal, row.deleted,
    );
  }

  // -------------------------------------------------------------------------------------------------------
  // Writes
  // -------------------------------------------------------------------------------------------------------

  /** Applies one batch atomically on behalf of `member`. RPC entry for POST /api/docs/batch. */
  async batch(member: string, batch: unknown): Promise<{ code: ErrorCode | null; body: string }> {
    this.ensureSchema();
    // results cross the RPC boundary as JSON text: the Worker forwards them without re-serialising
    const result = this.applyBatch(member, batch, null);
    return { code: result.ok ? null : result.error.code, body: JSON.stringify(result) };
  }

  private applyBatch(member: string, input: unknown, origin: WebSocket | null): BatchResult {
    try {
      validateBatch(input);
    } catch (err) {
      return { ok: false, error: toWireError(err) };
    }
    const batch = input;
    const ops: WireOp[] = batch.ops;

    // Idempotent retry: this write id was applied before — answer with the documents as they are now.
    const seen = this.sql.exec<{ seq: number }>('SELECT seq FROM applied WHERE mid = ?', batch.id).toArray()[0];
    if (seen) {
      return { ok: true, seq: this.seq, docs: this.currentDocs(ops, member) };
    }

    if (this.sql.databaseSize > RAFT_BYTES && ops.some((op) => op.op !== 'del' && op.op !== 'reveal')) {
      return { ok: false, error: { code: 'too_large', message: 'This Raft is full — delete something first' } };
    }

    const now = Date.now();
    const changed = new Map<string, { coll: string; id: string }>();
    let seq = this.seq;

    try {
      this.ctx.storage.transactionSync(() => {
        const seals = new Map<string, { coll: string; seal: string }>();
        ops.forEach((op, index) => {
          const row = this.loadRow(op.coll, op.id);
          const exists = row !== undefined && row.deleted === 0;
          const key = { coll: op.coll, id: op.id };

          // The other member's private or still-sealed document cannot be read, changed or replaced.
          if (exists && row.vis !== VIS_SHARED && row.created_by !== member) {
            throw new Rejection('forbidden', 'This document belongs to your partner', index);
          }
          if ('ifRev' in op && op.ifRev !== undefined) {
            const current = exists ? row.rev : 0;
            if (current !== op.ifRev) {
              throw new Rejection('conflict', `Expected revision ${op.ifRev}, found ${current}`, index, key);
            }
          }

          if (op.op === 'del') {
            if (!exists) return;
            this.saveRow({
              ...row, data: null, deleted: 1, seal: null, rev: row.rev + 1, seq: ++seq,
              updated_at: now, updated_by: member,
            });
            changed.set(`${op.coll}\n${op.id}`, key);
            return;
          }

          if (op.op === 'reveal') {
            if (!exists) throw new Rejection('not_found', 'There is no such document to reveal', index);
            if (row.vis === VIS_SHARED) return;
            // the seal key stays on the row: the partner's sealed document then opens as soon as it is written
            this.saveRow({ ...row, vis: VIS_SHARED, seq: ++seq });
            changed.set(`${op.coll}\n${op.id}`, key);
            return;
          }

          let data: Json | undefined;
          try {
            data = applyData(exists ? (JSON.parse(row.data ?? 'null') as Json) : undefined, op);
          } catch (err) {
            if (err instanceof OpError) throw new Rejection(err.code, err.message, index);
            throw err;
          }
          const text = JSON.stringify(data ?? null);
          if (exists) {
            this.saveRow({ ...row, data: text, rev: row.rev + 1, seq: ++seq, updated_at: now, updated_by: member });
          } else {
            const sealed = 'sealed' in op && op.sealed !== undefined ? op.sealed : null;
            const isPrivate = 'private' in op && op.private === true;
            this.saveRow({
              coll: op.coll,
              id: op.id,
              data: text,
              rev: (row?.rev ?? 0) + 1, // revisions keep counting across delete + re-create
              seq: ++seq,
              created_at: now,
              created_by: member,
              updated_at: now,
              updated_by: member,
              vis: sealed !== null ? VIS_SEALED : isPrivate ? privateVis(row, member) : VIS_SHARED,
              seal: sealed,
              deleted: 0,
            });
            if (sealed !== null) seals.set(`${op.coll}\n${sealed}`, { coll: op.coll, seal: sealed });
          }
          changed.set(`${op.coll}\n${op.id}`, key);
        });

        // Sealed reveal: once both members have written a document with the same seal key in the same
        // collection, every document carrying that key becomes shared — atomically with the write that
        // completed the pair. Rows that were revealed earlier keep their key and still count.
        for (const { coll, seal } of seals.values()) {
          const sealedRows = this.sql
            .exec<Row>('SELECT * FROM docs WHERE coll = ? AND seal = ? AND deleted = 0', coll, seal)
            .toArray();
          if (new Set(sealedRows.map((r) => r.created_by)).size < 2) continue;
          for (const r of sealedRows) {
            if (r.vis === VIS_SHARED) continue;
            this.saveRow({ ...r, vis: VIS_SHARED, seq: ++seq });
            changed.set(`${r.coll}\n${r.id}`, { coll: r.coll, id: r.id });
          }
        }

        this.sql.exec('INSERT INTO applied (mid, seq, at) VALUES (?, ?, ?)', batch.id, seq, now);
        this.setMeta('seq', seq);
      });
    } catch (err) {
      if (err instanceof Rejection) {
        const error: WireError = { code: err.code, message: err.message, index: err.index };
        const docs = err.key ? this.currentDocs([err.key], member) : undefined;
        return docs ? { ok: false, error, docs } : { ok: false, error };
      }
      throw err;
    }

    this.seq = seq;
    const rows: Row[] = [];
    for (const key of changed.values()) {
      const row = this.loadRow(key.coll, key.id);
      if (row) rows.push(row);
    }
    rows.sort((a, b) => a.seq - b.seq);
    this.broadcastRows(rows, origin);
    this.pushHook(() => {
      for (const row of rows) this.push?.onDocChange(row.coll, row.id);
    });
    this.maybePrune(now);
    return { ok: true, seq, docs: viewRows(rows, member) };
  }

  /** The current state of every document the ops touch, as `member` sees them. */
  private currentDocs(ops: readonly { coll: string; id: string }[], member: string): WireDoc[] {
    const out: WireDoc[] = [];
    const done = new Set<string>();
    for (const op of ops) {
      const key = `${op.coll}\n${op.id}`;
      if (done.has(key)) continue;
      done.add(key);
      const row = this.loadRow(op.coll, op.id);
      const doc = row ? viewRow(row, member) : null;
      if (doc) out.push(doc);
    }
    return out;
  }

  private maybePrune(now: number): void {
    if (now - this.lastPrune < DAY) return;
    this.lastPrune = now;
    this.setMeta('lastPrune', now);
    const floor = this.sql
      .exec<{ s: number | null }>('SELECT MAX(seq) AS s FROM docs WHERE deleted = 1 AND updated_at < ?', now - TOMBSTONE_TTL)
      .toArray()[0]?.s;
    if (floor) {
      this.sql.exec('DELETE FROM docs WHERE deleted = 1 AND updated_at < ?', now - TOMBSTONE_TTL);
      this.tombFloor = Math.max(this.tombFloor, Number(floor));
      this.setMeta('tombFloor', this.tombFloor);
    }
    this.sql.exec('DELETE FROM applied WHERE at < ?', now - APPLIED_TTL);
  }

  // -------------------------------------------------------------------------------------------------------
  // Reads
  // -------------------------------------------------------------------------------------------------------

  /**
   * One page of a collection's changes after `since` (0 = everything), as `member` sees them, as the JSON
   * text of a DocsPage. When the page is not the last one, `more` is true and `seq` is the next cursor.
   */
  async read(member: string, coll: string, since: number, cont: boolean): Promise<string> {
    this.ensureSchema();
    return JSON.stringify(this.readPage(member, { coll, since, cont }, { docs: PAGE_DOCS, bytes: PAGE_BYTES }));
  }

  /**
   * One page for each of the first queries, as the JSON text of a DocsAnswer. The page limits hold for the whole
   * answer: when they are used up the remaining queries stay unanswered, and the phone asks for those again.
   */
  async readMany(member: string, queries: DocsQuery[]): Promise<string> {
    this.ensureSchema();
    const left = { docs: PAGE_DOCS, bytes: PAGE_BYTES };
    const pages: DocsPage[] = [];
    for (const query of queries) {
      if (left.docs <= 0 || left.bytes <= 0) break;
      pages.push(this.readPage(member, query, left));
    }
    return JSON.stringify({ pages } satisfies DocsAnswer);
  }

  /** Reads one page and takes what it used off `left` (which has room for at least one document). */
  private readPage(member: string, { coll, since, cont }: DocsQuery, left: { docs: number; bytes: number }): DocsPage {
    // a cursor older than the oldest tombstone we kept cannot be answered with a delta: start over.
    // (`cont` marks the follow-up pages of a read that is already in progress.)
    const reset = !cont && since > 0 && since < this.tombFloor;
    const from = reset ? 0 : since;
    const cursor =
      from === 0 && !cont
        ? this.sql.exec<Row>('SELECT * FROM docs WHERE coll = ? AND deleted = 0 ORDER BY seq LIMIT ?', coll, left.docs + 1)
        : this.sql.exec<Row>('SELECT * FROM docs WHERE coll = ? AND seq > ? ORDER BY seq LIMIT ?', coll, from, left.docs + 1);
    const docs: WireDoc[] = [];
    let last = from;
    let more = false;
    for (const row of cursor) {
      if (left.docs <= 0 || left.bytes <= 0) {
        more = true;
        break;
      }
      left.docs--;
      left.bytes -= (row.data?.length ?? 0) + 200;
      last = row.seq;
      const doc = viewRow(row, member);
      if (doc) docs.push(doc);
    }
    return { seq: more ? last : this.seq, reset, more, docs };
  }

  /** One page of everything `member` can see (no tombstones), ordered by collection and id. */
  async exportPage(member: string, after: { coll: string; id: string } | null): Promise<{ docs: string[]; next: { coll: string; id: string } | null }> {
    this.ensureSchema();
    const cursor = after
      ? this.sql.exec<Row>(
          'SELECT * FROM docs WHERE deleted = 0 AND (coll > ? OR (coll = ? AND id > ?)) ORDER BY coll, id LIMIT ?',
          after.coll, after.coll, after.id, PAGE_DOCS + 1,
        )
      : this.sql.exec<Row>('SELECT * FROM docs WHERE deleted = 0 ORDER BY coll, id LIMIT ?', PAGE_DOCS + 1);
    const docs: string[] = [];
    let bytes = 0;
    let count = 0;
    let last: { coll: string; id: string } | null = null;
    let more = false;
    for (const row of cursor) {
      if (count >= PAGE_DOCS || bytes >= PAGE_BYTES) {
        more = true;
        break;
      }
      count++;
      last = { coll: row.coll, id: row.id };
      bytes += (row.data?.length ?? 0) + 200;
      const doc = viewRow(row, member);
      if (doc) {
        const { seq: _seq, deleted: _deleted, ...rest } = doc;
        docs.push(JSON.stringify(rest));
      }
    }
    return { docs, next: more ? last : null };
  }

  // -------------------------------------------------------------------------------------------------------
  // Web push (src/kits/meta-push/server)
  // -------------------------------------------------------------------------------------------------------

  /** Push starts with the first phone that registers; a Raft where nobody did never pays for it. */
  private async startPush(raft: PushRaft): Promise<void> {
    const { life } = this;
    const keys = await readVapid(this.env);
    if (this.life !== life) return; // the Raft was deleted meanwhile
    if (this.push && this.pushRaft) {
      Object.assign(this.pushRaft, raft); // the running dispatcher reads names from this object
      return;
    }
    this.pushRaft = raft;
    this.push = pushDispatcher(this.env, keys, this.sql, raft, {
      // The rule of every other read: a push is read by its recipient, so it is made from what they may see.
      getDoc: (coll, id, viewer) => {
        const row = this.loadRow(coll, id);
        return (row && viewRow(row, viewer)?.data) ?? null;
      },
      listDocs: (coll, viewer) =>
        viewRows(this.sql.exec<Row>('SELECT * FROM docs WHERE coll = ? AND deleted = 0', coll).toArray(), viewer)
          .filter((doc) => !doc.deleted && !doc.locked)
          .map(({ id, data }) => ({ id, data })),
      isForeground: (member) => this.liveSockets(member, null).some((att) => isFreshForeground(att, Date.now())),
      requestAlarm: (at) => this.ctx.waitUntil(this.wakeAt(at)),
    });
  }

  /** A push problem must never fail a write or a socket. */
  private pushHook(run: () => void): void {
    try {
      run();
    } catch (err) {
      pushProblem(err);
    }
  }

  /** One alarm serves presence and push: whoever needs it sooner wins. One at a time, so no request is lost. */
  private wakeAt(at: number): Promise<void> {
    this.arming = this.arming.catch(() => undefined).then(async () => {
      const next = await this.ctx.storage.getAlarm();
      if (next === null || at < next) await this.ctx.storage.setAlarm(at);
    });
    return this.arming;
  }

  /** A phone of `member` registered for push, changed zone or left. */
  async pushChanged(raft: PushRaft, member: string): Promise<void> {
    this.ensureSchema();
    await this.ctx.storage.put('push', raft);
    await this.startPush(raft);
    await this.push?.onSubscriptionsChanged(member);
    const next = this.push?.nextAlarmAt() ?? null;
    if (next !== null) await this.wakeAt(next);
  }

  /** The caller's own last delivery decisions. */
  async pushLog(member: string): Promise<string> {
    this.ensureSchema();
    return JSON.stringify({ rows: this.push?.recent(member) ?? [] });
  }

  // -------------------------------------------------------------------------------------------------------
  // Notifications from the Worker
  // -------------------------------------------------------------------------------------------------------

  /** Members or Raft details changed: tell every connected device to re-read /api/me. */
  async notifySpace(): Promise<void> {
    this.sendAll({ t: 'space' }, () => true);
  }

  /** A device signed out: drop its sockets. */
  async dropDevice(device: string): Promise<void> {
    this.ensureSchema();
    for (const ws of this.ctx.getWebSockets(`d:${device}`)) {
      this.socketGone(ws);
      this.goodbye(ws);
    }
  }

  /** The Raft was deleted: disconnect everyone and erase every document. */
  async destroy(): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) this.goodbye(ws);
    this.life++;
    this.push?.stop(); // it may be in the middle of sending
    this.push = null;
    this.pushRaft = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.schemaReady = false;
    this.seq = 0;
    this.tombFloor = 0;
    this.lastPrune = 0;
  }

  private goodbye(ws: WebSocket): void {
    try {
      const att = attachmentOf(ws);
      if (att) ws.serializeAttachment({ ...att, dead: true } satisfies Attachment);
      ws.send(JSON.stringify({ t: 'gone' } satisfies ServerMsg));
      ws.close(4001, 'signed out');
    } catch {
      // the socket is already closed
    }
  }

  // -------------------------------------------------------------------------------------------------------
  // WebSockets (hibernatable)
  // -------------------------------------------------------------------------------------------------------

  /** WebSocket upgrade, forwarded by the Worker after it authenticated the device token. */
  async fetch(request: Request): Promise<Response> {
    this.ensureSchema();
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 });
    }
    const member = request.headers.get('x-oh-member');
    const device = request.headers.get('x-oh-device');
    if (!member || !device) return new Response('Unauthorized', { status: 401 });
    const url = new URL(request.url);
    const sinceParam = url.searchParams.get('since');
    const since = sinceParam !== null && /^\d{1,15}$/.test(sinceParam) ? Number(sinceParam) : null;

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const now = Date.now();
    this.ctx.acceptWebSocket(server, [`m:${member}`, `d:${device}`]);
    const att: Attachment = { m: member, d: device, at: null, st: {}, t: now, u: now };
    server.serializeAttachment(att);

    // Backlog: everything this member may see that changed after `since` — or a resync order when the gap
    // is too large or older than the oldest tombstone we still have.
    let resync = false;
    let backlog: Row[] = [];
    if (since !== null && since < this.seq) {
      if (since < this.tombFloor) {
        resync = true;
      } else {
        let bytes = 0;
        for (const row of this.sql.exec<Row>('SELECT * FROM docs WHERE seq > ? ORDER BY seq LIMIT ?', since, BACKLOG_MAX + 1)) {
          backlog.push(row);
          bytes += row.data?.length ?? 0;
          if (backlog.length > BACKLOG_MAX || bytes > BACKLOG_BYTES) {
            resync = true;
            backlog = [];
            break;
          }
        }
      }
    }

    this.send(server, {
      t: 'ready',
      seq: this.seq,
      now,
      member,
      resync,
      presence: this.presenceOfOthers(member),
    });
    for (let i = 0; i < backlog.length; ) {
      const slice: Row[] = [];
      let bytes = 0;
      while (i < backlog.length && slice.length < PAGE_DOCS && bytes < PAGE_BYTES) {
        const row = backlog[i++]!;
        slice.push(row);
        bytes += row.data?.length ?? 0;
      }
      const seq = i >= backlog.length ? this.seq : slice[slice.length - 1]!.seq;
      this.send(server, { t: 'changes', seq, docs: viewRows(slice, member) });
    }

    this.broadcastPresence(member, null);
    await this.wakeAt(now + SWEEP_EVERY);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    this.ensureSchema();
    const att = attachmentOf(ws);
    if (!att || att.dead) return;
    if (typeof message !== 'string') {
      ws.close(1003, 'text frames only');
      return;
    }
    if (message.length > LIMITS.batchBytes || byteLength(message) > LIMITS.batchBytes) {
      this.send(ws, { t: 'error', error: { code: 'too_large', message: 'Message too large' } });
      return;
    }
    let msg: ClientMsg;
    try {
      msg = JSON.parse(message) as ClientMsg;
    } catch {
      this.send(ws, { t: 'error', error: { code: 'invalid', message: 'Messages must be JSON' } });
      return;
    }
    if (!isPlainObject(msg as unknown as Json)) {
      this.send(ws, { t: 'error', error: { code: 'invalid', message: 'Messages must be JSON objects' } });
      return;
    }

    switch (msg.t) {
      case 'batch': {
        if (!isValidName(msg.id)) {
          this.send(ws, { t: 'error', error: { code: 'invalid', message: 'batch: bad id' } });
          return;
        }
        let result: BatchResult;
        try {
          result = this.applyBatch(att.m, { id: msg.id, ops: msg.ops }, ws);
        } catch (err) {
          // always answer: an unanswered write would be re-sent on every reconnect, forever
          console.error(JSON.stringify({ level: 'error', where: 'batch', message: err instanceof Error ? err.message : String(err) }));
          result = { ok: false, error: { code: 'internal', message: 'The server could not store this' } };
        }
        this.send(ws, { t: 'ack', id: msg.id, result });
        return;
      }
      case 'presence': {
        const next: Attachment = { ...att, u: Date.now() };
        if (msg.at !== undefined) {
          if (msg.at !== null && (typeof msg.at !== 'string' || msg.at.length > LIMITS.routeLength)) {
            this.send(ws, { t: 'error', error: { code: 'invalid', message: 'presence: bad route' } });
            return;
          }
          next.at = msg.at;
        }
        if (msg.state !== undefined) {
          if (!isPlainObject(msg.state) || !isJson(msg.state) || byteLength(JSON.stringify(msg.state)) > LIMITS.presenceBytes) {
            this.send(ws, { t: 'error', error: { code: 'too_large', message: 'presence: state must be a small JSON object' } });
            return;
          }
          next.st = msg.state;
        }
        ws.serializeAttachment(next);
        this.broadcastPresence(att.m, null);
        return;
      }
      case 'fg': {
        // for the push decision only: not presence, never fanned out
        const on = msg.on === true;
        ws.serializeAttachment({ ...att, fg: on, fgAt: Date.now() } satisfies Attachment);
        this.pushHook(() => this.push?.onForeground(att.m, on));
        return;
      }
      case 'msg': {
        if (!isValidName(msg.ch) || msg.d === undefined || !isJson(msg.d)) {
          this.send(ws, { t: 'error', error: { code: 'invalid', message: 'msg: bad channel or payload' } });
          return;
        }
        if (byteLength(JSON.stringify(msg.d)) > LIMITS.channelBytes) {
          this.send(ws, { t: 'error', error: { code: 'too_large', message: 'Channel messages can hold at most 16 KB' } });
          return;
        }
        // relayed to the partner's devices only — never echoed to the sender
        this.sendAll({ t: 'msg', ch: msg.ch, from: att.m, d: msg.d }, (other) => other.m !== att.m);
        return;
      }
      default:
        this.send(ws, { t: 'error', error: { code: 'invalid', message: 'Unknown message type' } });
    }
  }

  async webSocketClose(ws: WebSocket, code: number, _reason: string, _wasClean: boolean): Promise<void> {
    this.socketGone(ws);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, 'bye');
    } catch {
      // already closed
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.socketGone(ws);
  }

  private socketGone(ws: WebSocket): void {
    const att = attachmentOf(ws);
    if (!att || att.dead) return; // (after destroy() every socket is dead: nothing is written back)
    this.ensureSchema();
    try {
      ws.serializeAttachment({ ...att, dead: true } satisfies Attachment);
    } catch {
      // attachment can no longer be written; `except` below covers it
    }
    if (!this.liveSockets(att.m, ws).length) this.setMeta(`seen:${att.m}`, Date.now());
    this.broadcastPresence(att.m, ws);
  }

  /** Presence sweep: sockets that stopped pinging (a phone that vanished without closing) are dropped. */
  async alarm(): Promise<void> {
    this.ensureSchema();
    const now = Date.now();
    let live = 0;
    for (const ws of this.ctx.getWebSockets()) {
      const att = attachmentOf(ws);
      if (!att || att.dead) continue;
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? att.t;
      if (now - Math.max(lastPing, att.t) > STALE_AFTER) {
        this.socketGone(ws);
        try {
          ws.close(4000, 'stale');
        } catch {
          // already closed
        }
      } else {
        live++;
      }
    }
    if (live > 0) await this.wakeAt(now + SWEEP_EVERY);
    // asks for its own next alarm through wakeAt(); a problem there must not make the alarm of the whole Raft fail
    await this.push?.onAlarm().catch(pushProblem);
  }

  // -------------------------------------------------------------------------------------------------------
  // Fan-out helpers
  // -------------------------------------------------------------------------------------------------------

  private send(ws: WebSocket, msg: ServerMsg): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // the socket closed under us; its close handler updates presence
    }
  }

  private sendAll(msg: ServerMsg, to: (att: Attachment) => boolean): void {
    const text = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      const att = attachmentOf(ws);
      if (!att || att.dead || !to(att)) continue;
      try {
        ws.send(text);
      } catch {
        // closed
      }
    }
  }

  /** Sends changed rows to every socket except `origin` (which gets them in its ack), each in its member's view. */
  private broadcastRows(rows: Row[], origin: WebSocket | null): void {
    if (!rows.length) return;
    const cache = new Map<string, string | null>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === origin) continue;
      const att = attachmentOf(ws);
      if (!att || att.dead) continue;
      let text = cache.get(att.m);
      if (text === undefined) {
        const docs = viewRows(rows, att.m);
        text = docs.length ? JSON.stringify({ t: 'changes', seq: this.seq, docs } satisfies ServerMsg) : null;
        cache.set(att.m, text);
      }
      if (text === null) continue;
      try {
        ws.send(text);
      } catch {
        // closed
      }
    }
  }

  private liveSockets(member: string, except: WebSocket | null): Attachment[] {
    const out: Attachment[] = [];
    for (const ws of this.ctx.getWebSockets(`m:${member}`)) {
      if (ws === except) continue;
      const att = attachmentOf(ws);
      if (att && !att.dead) out.push(att);
    }
    return out;
  }

  private presenceOf(member: string, except: WebSocket | null): WirePresence {
    const sockets = this.liveSockets(member, except);
    if (!sockets.length) {
      const seen = this.getMeta(`seen:${member}`);
      return { member, online: false, at: null, lastSeen: seen || null, state: {} };
    }
    const latest = sockets.reduce((a, b) => (b.u > a.u ? b : a));
    return { member, online: true, at: latest.at, lastSeen: Date.now(), state: latest.st };
  }

  private presenceOfOthers(member: string): WirePresence[] {
    const others = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const att = attachmentOf(ws);
      if (att && !att.dead && att.m !== member) others.add(att.m);
    }
    for (const row of this.sql.exec<{ k: string }>("SELECT k FROM meta WHERE k LIKE 'seen:%'")) {
      const id = row.k.slice(5);
      if (id !== member) others.add(id);
    }
    return [...others].map((id) => this.presenceOf(id, null));
  }

  private broadcastPresence(member: string, except: WebSocket | null): void {
    const presence = this.presenceOf(member, except);
    this.sendAll({ t: 'presence', presence }, (att) => att.m !== member);
  }
}

function pushProblem(err: unknown): void {
  console.error(JSON.stringify({ level: 'error', where: 'push', message: err instanceof Error ? err.message : String(err) }));
}

function attachmentOf(ws: WebSocket): Attachment | null {
  try {
    const att = ws.deserializeAttachment() as Attachment | null;
    return att && typeof att.m === 'string' ? att : null;
  } catch {
    return null;
  }
}

function viewRows(rows: Row[], member: string): WireDoc[] {
  const out: WireDoc[] = [];
  for (const row of rows) {
    const doc = viewRow(row, member);
    if (doc) out.push(doc);
  }
  return out;
}

/** Which kind of private a new document is, given the tombstone it replaces (if any). */
function privateVis(tombstone: Row | undefined, author: string): number {
  if (!tombstone) return VIS_PRIVATE;
  return tombstone.vis === VIS_PRIVATE && tombstone.created_by === author ? VIS_PRIVATE : VIS_PRIVATE_KNOWN;
}

function toWireError(err: unknown): WireError {
  if (err instanceof OpError) return { code: err.code, message: err.message };
  throw err;
}
