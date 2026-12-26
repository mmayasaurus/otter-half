// Storage of the Worker half (spec 5.1, 5.2). Two thin typed wrappers: SQLite inside the Raft's Durable Object for
// the pipeline, D1 for the subscriptions. Both take the smallest interface that the real thing satisfies, so the
// tests run the same SQL on a real SQLite.
import { PUSH_CONFIG } from './config';
import type { DigestState, PushPayload, PushSubRow, SendOpts } from './types';

type SqlValue = string | number | null;

/** What `ctx.storage.sql` offers. */
export interface SqlLike {
  exec(query: string, ...bindings: SqlValue[]): { toArray(): Record<string, unknown>[] };
}

export interface PendingRow { noticeId: string; memberId: string; dueAt: number; stage: 0 | 1 }
export interface HeldRow { noticeId: string; memberId: string; releaseAt: number; reason: string; heldAt: number }
export interface MemberRow {
  memberId: string;
  /** The recipient's DayKey the three counters belong to. */
  day: string | null;
  touch: number;
  turn: number;
  system: number;
  lastTurnPushAt: number | null;
  lastFgAt: number | null;
  digest: DigestState | null;
  nextDigestAt: number | null;
  /** The zone of the newest subscription, kept here so a prefs write can plan the next slot at once. */
  tz: string | null;
}
/** What a push adds to the counters once one phone has taken it. */
export interface PushCount { touch: 0 | 1; turn: 0 | 1; system: 0 | 1 }
export interface RetryRow {
  id: string;
  pushId: string;
  subId: string;
  memberId: string;
  noticeId: string | null;
  kind: string;
  payload: PushPayload;
  opts: SendOpts;
  /** Null when another phone already took this push and it has been counted. */
  count: PushCount | null;
  notBefore: number;
  tries: number;
  expiresAt: number;
}
export interface LogRow { at: number; memberId: string; kind: string; how: string; reason: string; statuses: string | null }

const TABLES = [
  `CREATE TABLE IF NOT EXISTS push_pending (notice_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, due_at INTEGER NOT NULL, stage INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS push_held (notice_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, release_at INTEGER NOT NULL, reason TEXT NOT NULL, held_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_seen (notice_id TEXT PRIMARY KEY, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_member (member_id TEXT PRIMARY KEY, day TEXT, touch INTEGER NOT NULL DEFAULT 0, turn INTEGER NOT NULL DEFAULT 0,
     system INTEGER NOT NULL DEFAULT 0, last_turn_push_at INTEGER, last_fg_at INTEGER, digest_json TEXT, next_digest_at INTEGER, tz TEXT)`,
  `CREATE TABLE IF NOT EXISTS push_retry (id TEXT PRIMARY KEY, push_id TEXT NOT NULL, sub_id TEXT NOT NULL, member_id TEXT NOT NULL, notice_id TEXT,
     kind TEXT NOT NULL, payload_json TEXT NOT NULL, opts_json TEXT NOT NULL, count_json TEXT, not_before INTEGER NOT NULL, tries INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, member_id TEXT NOT NULL, kind TEXT NOT NULL,
     how TEXT NOT NULL, reason TEXT NOT NULL, statuses TEXT)`,
];

const n = (v: unknown): number => Number(v);
const nn = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const s = (v: unknown): string => String(v);
const sn = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

/** The Durable Object's own tables. Every method is synchronous, like the storage underneath. */
export class PushStore {
  constructor(private readonly sql: SqlLike) {
    for (const table of TABLES) sql.exec(table);
  }

  private rows(query: string, ...b: SqlValue[]): Record<string, unknown>[] {
    return this.sql.exec(query, ...b).toArray();
  }

  // ---- notices waiting for a verdict
  seenAt(noticeId: string): number | null {
    return nn(this.rows('SELECT at FROM push_seen WHERE notice_id = ?', noticeId)[0]?.at);
  }
  markSeen(noticeId: string, at: number): void {
    this.sql.exec('INSERT INTO push_seen (notice_id, at) VALUES (?, ?) ON CONFLICT (notice_id) DO UPDATE SET at = excluded.at', noticeId, at);
  }
  forgetSeenBefore(at: number): void {
    this.sql.exec('DELETE FROM push_seen WHERE at < ?', at);
  }
  /** A row that is already there keeps its earlier due time, so a burst becomes one decision. */
  addPending(noticeId: string, memberId: string, dueAt: number): void {
    this.sql.exec('INSERT INTO push_pending (notice_id, member_id, due_at, stage) VALUES (?, ?, ?, 0) ON CONFLICT (notice_id) DO NOTHING', noticeId, memberId, dueAt);
  }
  waitForAck(noticeId: string, dueAt: number): void {
    this.sql.exec('UPDATE push_pending SET stage = 1, due_at = ? WHERE notice_id = ?', dueAt, noticeId);
  }
  duePending(now: number): PendingRow[] {
    return this.rows('SELECT * FROM push_pending WHERE due_at <= ? ORDER BY due_at, notice_id LIMIT 200', now).map((r) => ({
      noticeId: s(r.notice_id), memberId: s(r.member_id), dueAt: n(r.due_at), stage: n(r.stage) === 1 ? 1 : 0,
    }));
  }
  isPending(noticeId: string): boolean {
    return this.rows('SELECT 1 AS x FROM push_pending WHERE notice_id = ?', noticeId).length > 0;
  }
  /** Returns false when the row was already gone (settled while something else was being sent). */
  dropPending(noticeId: string): boolean {
    const there = this.isPending(noticeId);
    this.sql.exec('DELETE FROM push_pending WHERE notice_id = ?', noticeId);
    return there;
  }

  // ---- held for later
  hold(row: HeldRow): void {
    this.sql.exec(
      `INSERT INTO push_held (notice_id, member_id, release_at, reason, held_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (notice_id) DO UPDATE SET release_at = excluded.release_at, reason = excluded.reason`,
      row.noticeId, row.memberId, row.releaseAt, row.reason, row.heldAt,
    );
  }
  dueHeldMembers(now: number): string[] {
    return this.rows('SELECT DISTINCT member_id FROM push_held WHERE release_at <= ? ORDER BY member_id', now).map((r) => s(r.member_id));
  }
  dueHeld(memberId: string, now: number): HeldRow[] {
    return this.rows('SELECT * FROM push_held WHERE member_id = ? AND release_at <= ? ORDER BY held_at, notice_id', memberId, now).map((r) => ({
      noticeId: s(r.notice_id), memberId: s(r.member_id), releaseAt: n(r.release_at), reason: s(r.reason), heldAt: n(r.held_at),
    }));
  }
  dropHeld(noticeId: string): void {
    this.sql.exec('DELETE FROM push_held WHERE notice_id = ?', noticeId);
  }
  dropHeldOf(memberId: string): void {
    this.sql.exec('DELETE FROM push_held WHERE member_id = ?', memberId);
  }

  // ---- per member
  member(memberId: string): MemberRow {
    const r = this.rows('SELECT * FROM push_member WHERE member_id = ?', memberId)[0];
    if (!r) return { memberId, day: null, touch: 0, turn: 0, system: 0, lastTurnPushAt: null, lastFgAt: null, digest: null, nextDigestAt: null, tz: null };
    const digest = sn(r.digest_json);
    return {
      memberId, day: sn(r.day), touch: n(r.touch), turn: n(r.turn), system: n(r.system),
      lastTurnPushAt: nn(r.last_turn_push_at), lastFgAt: nn(r.last_fg_at),
      digest: digest ? (JSON.parse(digest) as DigestState) : null, nextDigestAt: nn(r.next_digest_at), tz: sn(r.tz),
    };
  }
  saveMember(m: MemberRow): void {
    this.sql.exec(
      `INSERT OR REPLACE INTO push_member (member_id, day, touch, turn, system, last_turn_push_at, last_fg_at, digest_json, next_digest_at, tz)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      m.memberId, m.day, m.touch, m.turn, m.system, m.lastTurnPushAt, m.lastFgAt, m.digest ? JSON.stringify(m.digest) : null, m.nextDigestAt, m.tz,
    );
  }
  dueDigests(now: number): string[] {
    return this.rows('SELECT member_id FROM push_member WHERE next_digest_at <= ? ORDER BY member_id', now).map((r) => s(r.member_id));
  }

  // ---- retries
  addRetry(r: RetryRow): void {
    this.sql.exec(
      `INSERT OR REPLACE INTO push_retry (id, push_id, sub_id, member_id, notice_id, kind, payload_json, opts_json, count_json, not_before, tries, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      r.id, r.pushId, r.subId, r.memberId, r.noticeId, r.kind, JSON.stringify(r.payload), JSON.stringify(r.opts),
      r.count ? JSON.stringify(r.count) : null, r.notBefore, r.tries, r.expiresAt,
    );
  }
  dueRetries(now: number): RetryRow[] {
    return this.rows('SELECT * FROM push_retry WHERE not_before <= ? ORDER BY not_before, id LIMIT 100', now).map((r) => ({
      id: s(r.id), pushId: s(r.push_id), subId: s(r.sub_id), memberId: s(r.member_id), noticeId: sn(r.notice_id), kind: s(r.kind),
      payload: JSON.parse(s(r.payload_json)) as PushPayload, opts: JSON.parse(s(r.opts_json)) as SendOpts,
      count: r.count_json ? (JSON.parse(s(r.count_json)) as PushCount) : null,
      notBefore: n(r.not_before), tries: n(r.tries), expiresAt: n(r.expires_at),
    }));
  }
  dropRetry(id: string): void {
    this.sql.exec('DELETE FROM push_retry WHERE id = ?', id);
  }
  dropRetriesOf(noticeId: string): void {
    this.sql.exec('DELETE FROM push_retry WHERE notice_id = ?', noticeId);
  }
  /** One phone took this push after all: its other retries must not be counted a second time. */
  countedPush(pushId: string): void {
    this.sql.exec('UPDATE push_retry SET count_json = NULL WHERE push_id = ?', pushId);
  }

  // ---- the member's own log
  log(row: LogRow): void {
    this.sql.exec('INSERT INTO push_log (at, member_id, kind, how, reason, statuses) VALUES (?, ?, ?, ?, ?, ?)', row.at, row.memberId, row.kind, row.how, row.reason, row.statuses);
    this.sql.exec('DELETE FROM push_log WHERE member_id = ? AND id NOT IN (SELECT id FROM push_log WHERE member_id = ? ORDER BY id DESC LIMIT ?)', row.memberId, row.memberId, PUSH_CONFIG.logRows);
  }
  /** Newest first. Holds no title, body or link, and is only ever answered to the member it is about. */
  logOf(memberId: string): Omit<LogRow, 'memberId'>[] {
    return this.rows('SELECT at, kind, how, reason, statuses FROM push_log WHERE member_id = ? ORDER BY id DESC', memberId).map((r) => ({
      at: n(r.at), kind: s(r.kind), how: s(r.how), reason: s(r.reason), statuses: sn(r.statuses),
    }));
  }

  // ---- the alarm, and leaving
  nextAt(): number | null {
    const r = this.rows(
      `SELECT MIN(at) AS at FROM (SELECT MIN(due_at) AS at FROM push_pending UNION ALL SELECT MIN(release_at) FROM push_held
       UNION ALL SELECT MIN(not_before) FROM push_retry UNION ALL SELECT MIN(next_digest_at) FROM push_member)`,
    )[0];
    return nn(r?.at);
  }
  forgetMember(memberId: string): void {
    for (const t of ['push_pending', 'push_held', 'push_member', 'push_retry', 'push_log']) this.sql.exec(`DELETE FROM ${t} WHERE member_id = ?`, memberId);
  }
}

// ---- subscriptions (D1) ----------------------------------------------------------------------------------

/** What `env.DB` offers. */
export interface D1Like {
  prepare(query: string): { bind(...values: SqlValue[]): { all(): Promise<{ results: unknown[] }>; run(): Promise<unknown> } };
}

export interface SubStore {
  /** Every row of a member, newest first. */
  of(spaceId: string, memberId: string): Promise<PushSubRow[]>;
  byId(id: string): Promise<PushSubRow | null>;
  /** Upsert by device; at most `maxSubsPerMember` rows survive per member. */
  put(row: PushSubRow): Promise<void>;
  sent(id: string, now: number): Promise<void>;
  /** Count a failure; the row goes after `maxFails` in a row. */
  failed(id: string): Promise<void>;
  backOff(id: string, until: number): Promise<void>;
  drop(id: string): Promise<void>;
  dropDevice(deviceId: string): Promise<void>;
  dropMember(spaceId: string, memberId: string): Promise<void>;
  dropSpace(spaceId: string): Promise<void>;
}

/** The table is server/push_subscriptions.sql, applied as a D1 migration. */
export function d1Subs(db: D1Like): SubStore {
  const run = async (q: string, ...v: SqlValue[]): Promise<void> => {
    await db.prepare(q).bind(...v).run();
  };
  const all = async (q: string, ...v: SqlValue[]): Promise<PushSubRow[]> => (await db.prepare(q).bind(...v).all()).results as PushSubRow[];
  const of: SubStore['of'] = (spaceId, memberId) =>
    all('SELECT * FROM push_subscriptions WHERE space_id = ? AND member_id = ? ORDER BY updated_at DESC, id', spaceId, memberId);
  const drop: SubStore['drop'] = (id) => run('DELETE FROM push_subscriptions WHERE id = ?', id);
  return {
    of,
    byId: async (id) => (await all('SELECT * FROM push_subscriptions WHERE id = ?', id))[0] ?? null,
    async put(r) {
      await run('DELETE FROM push_subscriptions WHERE endpoint = ? AND device_id <> ?', r.endpoint, r.device_id);
      await run(
        `INSERT INTO push_subscriptions (id, space_id, member_id, device_id, endpoint, p256dh, auth, platform, tz, created_at, updated_at, last_ok_at, fail_count, backoff_until)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, NULL)
         ON CONFLICT (device_id) DO UPDATE SET space_id = excluded.space_id, member_id = excluded.member_id, endpoint = excluded.endpoint,
           p256dh = excluded.p256dh, auth = excluded.auth, platform = excluded.platform, tz = excluded.tz, updated_at = excluded.updated_at,
           fail_count = 0, backoff_until = NULL`,
        r.id, r.space_id, r.member_id, r.device_id, r.endpoint, r.p256dh, r.auth, r.platform, r.tz, r.created_at, r.updated_at,
      );
      for (const old of (await of(r.space_id, r.member_id)).slice(PUSH_CONFIG.maxSubsPerMember)) await drop(old.id);
    },
    sent: (id, now) => run('UPDATE push_subscriptions SET last_ok_at = ?, fail_count = 0, backoff_until = NULL WHERE id = ?', now, id),
    async failed(id) {
      await run('UPDATE push_subscriptions SET fail_count = fail_count + 1 WHERE id = ?', id);
      await run('DELETE FROM push_subscriptions WHERE id = ? AND fail_count >= ?', id, PUSH_CONFIG.maxFails);
    },
    backOff: (id, until) => run('UPDATE push_subscriptions SET backoff_until = ? WHERE id = ?', until, id),
    drop,
    dropDevice: (deviceId) => run('DELETE FROM push_subscriptions WHERE device_id = ?', deviceId),
    dropMember: (spaceId, memberId) => run('DELETE FROM push_subscriptions WHERE space_id = ? AND member_id = ?', spaceId, memberId),
    dropSpace: (spaceId) => run('DELETE FROM push_subscriptions WHERE space_id = ?', spaceId),
  };
}
