// Storage of the Worker half (spec 5.1, 5.2). Two thin typed wrappers: SQLite inside the Raft's Durable Object for
// the pipeline, D1 for the subscriptions. Both take the smallest interface that the real thing satisfies, so the
// tests run the same SQL on a real SQLite.
import { PUSH_CONFIG } from './config';
import type { DigestState, PushSubRow } from './types';

type SqlValue = string | number | null;

/** What `ctx.storage.sql` offers. */
export interface SqlLike {
  exec(query: string, ...bindings: SqlValue[]): { toArray(): Record<string, unknown>[] };
}

/** Settling (0), waiting for proof that the phone saw it (1), or for a push service that asked for patience (2). */
export type PendingStage = 0 | 1 | 2;
export interface PendingRow {
  noticeId: string;
  memberId: string;
  dueAt: number;
  stage: PendingStage;
  /** Since when this row waits, and when the newest send of the bottle landed here (this object's own clock). */
  since: number;
  sentAt: number;
  /** The bottle's own `at` when the wait began: an acknowledgement of this send or a later one is a sign of life. */
  firstAt: number;
}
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
/** What a push was about, never what it said: a retry finds its words again, as they are by then. */
export interface RetryAbout {
  type: 'notice' | 'bundle' | 'digest' | 'farewell';
  why?: 'turn' | 'morning' | 'quiet';
  notices: { id: string; at: number }[];
}
export interface RetryRow {
  id: string;
  pushId: string;
  subId: string;
  memberId: string;
  about: RetryAbout;
  /** When it was first tried. */
  at: number;
  /** Another phone already took this push and it has been counted. */
  counted: boolean;
  notBefore: number;
  tries: number;
  expiresAt: number;
}
export interface LogRow { at: number; memberId: string; kind: string; how: string; reason: string; statuses: string | null }

const TABLES = [
  `CREATE TABLE IF NOT EXISTS push_pending (notice_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, due_at INTEGER NOT NULL, stage INTEGER NOT NULL DEFAULT 0,
     since INTEGER NOT NULL, sent_at INTEGER NOT NULL, first_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_held (notice_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, release_at INTEGER NOT NULL, reason TEXT NOT NULL, held_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_seen (notice_id TEXT PRIMARY KEY, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_member (member_id TEXT PRIMARY KEY, day TEXT, touch INTEGER NOT NULL DEFAULT 0, turn INTEGER NOT NULL DEFAULT 0,
     system INTEGER NOT NULL DEFAULT 0, last_turn_push_at INTEGER, last_fg_at INTEGER, digest_json TEXT, next_digest_at INTEGER, tz TEXT)`,
  `CREATE TABLE IF NOT EXISTS push_retry (id TEXT PRIMARY KEY, push_id TEXT NOT NULL, sub_id TEXT NOT NULL, member_id TEXT NOT NULL,
     about_json TEXT NOT NULL, at INTEGER NOT NULL, counted INTEGER NOT NULL, not_before INTEGER NOT NULL, tries INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_rung (member_id TEXT NOT NULL, notice_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (member_id, notice_id))`,
  `CREATE TABLE IF NOT EXISTS push_stall (work TEXT PRIMARY KEY, fails INTEGER NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, member_id TEXT NOT NULL, kind TEXT NOT NULL,
     how TEXT NOT NULL, reason TEXT NOT NULL, statuses TEXT)`,
];

const n = (v: unknown): number => Number(v);
const nn = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const s = (v: unknown): string => String(v);
const sn = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));

/** The Durable Object's own tables. Every method is synchronous, like the storage underneath. */
export class PushStore {
  constructor(private sql: SqlLike) {
    for (const table of TABLES) sql.exec(table);
  }

  /** The Raft is being deleted: whoever still holds this store can neither read nor write any more. */
  close(): void {
    this.sql = {
      exec() {
        throw new Error('push has stopped');
      },
    };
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
    this.sql.exec('DELETE FROM push_stall WHERE at < ?', at);
  }
  /** A row that is already there keeps its due time, so a burst becomes one decision; it only learns of the newer send. */
  addPending(noticeId: string, memberId: string, at: number, now: number): void {
    this.sql.exec(
      `INSERT INTO push_pending (notice_id, member_id, due_at, stage, since, sent_at, first_at) VALUES (?, ?, ?, 0, ?, ?, ?)
       ON CONFLICT (notice_id) DO UPDATE SET sent_at = excluded.sent_at, member_id = excluded.member_id`,
      noticeId, memberId, now + PUSH_CONFIG.settleMs, now, now, at,
    );
  }
  waitForAck(noticeId: string, dueAt: number, since: number, firstAt: number): void {
    this.sql.exec('UPDATE push_pending SET stage = 1, due_at = ?, since = ?, first_at = ? WHERE notice_id = ?', dueAt, since, firstAt, noticeId);
  }
  waitForService(noticeId: string, dueAt: number): void {
    this.sql.exec('UPDATE push_pending SET stage = 2, due_at = ? WHERE notice_id = ?', dueAt, noticeId);
  }
  postponePending(noticeId: string, dueAt: number): void {
    this.sql.exec('UPDATE push_pending SET due_at = ? WHERE notice_id = ?', dueAt, noticeId);
  }
  private static pendingRow(r: Record<string, unknown>): PendingRow {
    return {
      noticeId: s(r.notice_id), memberId: s(r.member_id), dueAt: n(r.due_at), stage: n(r.stage) as PendingStage,
      since: n(r.since), sentAt: n(r.sent_at), firstAt: n(r.first_at),
    };
  }
  duePending(memberId: string, now: number): PendingRow[] {
    return this.rows('SELECT * FROM push_pending WHERE member_id = ? AND due_at <= ? ORDER BY due_at, notice_id LIMIT 200', memberId, now).map(PushStore.pendingRow);
  }
  pending(noticeId: string): PendingRow | null {
    const r = this.rows('SELECT * FROM push_pending WHERE notice_id = ?', noticeId)[0];
    return r ? PushStore.pendingRow(r) : null;
  }
  dropPending(noticeId: string): void {
    this.sql.exec('DELETE FROM push_pending WHERE notice_id = ?', noticeId);
  }

  // ---- held for later
  hold(row: HeldRow): void {
    this.sql.exec(
      `INSERT INTO push_held (notice_id, member_id, release_at, reason, held_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (notice_id) DO UPDATE SET release_at = excluded.release_at, reason = excluded.reason`,
      row.noticeId, row.memberId, row.releaseAt, row.reason, row.heldAt,
    );
  }
  dueHeld(memberId: string, now: number): HeldRow[] {
    return this.rows('SELECT * FROM push_held WHERE member_id = ? AND release_at <= ? ORDER BY held_at, notice_id', memberId, now).map((r) => ({
      noticeId: s(r.notice_id), memberId: s(r.member_id), releaseAt: n(r.release_at), reason: s(r.reason), heldAt: n(r.held_at),
    }));
  }
  dropHeld(noticeId: string): void {
    this.sql.exec('DELETE FROM push_held WHERE notice_id = ?', noticeId);
  }
  /** Move everything of a member that is due. */
  postponeHeld(memberId: string, now: number, releaseAt: number): void {
    this.sql.exec('UPDATE push_held SET release_at = ? WHERE member_id = ? AND release_at <= ?', releaseAt, memberId, now);
  }
  /** The member looks at the tray: held bottles, second tries and those waiting for a push service are old news. */
  dropWaitingOf(memberId: string): void {
    this.sql.exec('DELETE FROM push_held WHERE member_id = ?', memberId);
    this.sql.exec('DELETE FROM push_retry WHERE member_id = ?', memberId);
    this.sql.exec('DELETE FROM push_pending WHERE member_id = ? AND stage = 2', memberId);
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
  /** Everyone with something to do by now. */
  dueMembers(now: number): string[] {
    return this.rows(
      `SELECT member_id FROM push_retry WHERE not_before <= ? UNION SELECT member_id FROM push_pending WHERE due_at <= ?
       UNION SELECT member_id FROM push_held WHERE release_at <= ? UNION SELECT member_id FROM push_member WHERE next_digest_at <= ?`,
      now, now, now, now,
    ).map((r) => s(r.member_id));
  }
  /** A bottle of the partner rang. Remembered for as long as the limit looks back. */
  rung(memberId: string, noticeId: string, now: number, windowMs: number): void {
    this.sql.exec('INSERT OR REPLACE INTO push_rung (member_id, notice_id, at) VALUES (?, ?, ?)', memberId, noticeId, now);
    this.sql.exec('DELETE FROM push_rung WHERE at <= ?', now - windowMs);
  }
  /** How many other bottles rang since then. One that is sent again and again, as a chat does, counts once. */
  rungSince(memberId: string, noticeId: string, since: number): number {
    return n(this.rows('SELECT COUNT(*) AS n FROM push_rung WHERE member_id = ? AND notice_id <> ? AND at > ?', memberId, noticeId, since)[0]?.n);
  }

  // ---- retries
  addRetry(r: RetryRow): void {
    this.sql.exec(
      `INSERT OR REPLACE INTO push_retry (id, push_id, sub_id, member_id, about_json, at, counted, not_before, tries, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      r.id, r.pushId, r.subId, r.memberId, JSON.stringify(r.about), r.at, r.counted ? 1 : 0, r.notBefore, r.tries, r.expiresAt,
    );
  }
  private static retryRow(r: Record<string, unknown>): RetryRow {
    return {
      id: s(r.id), pushId: s(r.push_id), subId: s(r.sub_id), memberId: s(r.member_id), about: JSON.parse(s(r.about_json)) as RetryAbout,
      at: n(r.at), counted: n(r.counted) === 1, notBefore: n(r.not_before), tries: n(r.tries), expiresAt: n(r.expires_at),
    };
  }
  dueRetries(memberId: string, now: number): RetryRow[] {
    return this.rows('SELECT * FROM push_retry WHERE member_id = ? AND not_before <= ? ORDER BY not_before, id LIMIT 100', memberId, now).map(PushStore.retryRow);
  }
  /** Take a retry off its queue. Null when it went away meanwhile. */
  takeRetry(id: string): RetryRow | null {
    const r = this.rows('SELECT * FROM push_retry WHERE id = ?', id)[0];
    this.sql.exec('DELETE FROM push_retry WHERE id = ?', id);
    return r ? PushStore.retryRow(r) : null;
  }
  postponeRetry(id: string, notBefore: number): void {
    this.sql.exec('UPDATE push_retry SET not_before = ? WHERE id = ?', notBefore, id);
  }
  /** One phone took this push after all: its other retries must not be counted a second time. */
  countedPush(pushId: string): void {
    this.sql.exec('UPDATE push_retry SET counted = 1 WHERE push_id = ?', pushId);
  }

  // ---- work that could not be done
  /** Counts one more failure in a row of the same piece of work. */
  stall(work: string, now: number): number {
    this.sql.exec('INSERT INTO push_stall (work, fails, at) VALUES (?, 1, ?) ON CONFLICT (work) DO UPDATE SET fails = fails + 1, at = excluded.at', work, now);
    return n(this.rows('SELECT fails FROM push_stall WHERE work = ?', work)[0]?.fails);
  }
  unstall(work: string): void {
    this.sql.exec('DELETE FROM push_stall WHERE work = ?', work);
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
    for (const t of ['push_pending', 'push_held', 'push_member', 'push_retry', 'push_rung', 'push_log']) this.sql.exec(`DELETE FROM ${t} WHERE member_id = ?`, memberId);
  }
}

// ---- subscriptions (D1) ----------------------------------------------------------------------------------

/** What `env.DB` offers. */
export interface D1Like {
  prepare(query: string): { bind(...values: SqlValue[]): { all(): Promise<{ results: unknown[] }>; run(): Promise<unknown> } };
}

export interface SubStore {
  /** Every phone of a member that is signed in, newest first. */
  of(spaceId: string, memberId: string): Promise<PushSubRow[]>;
  /** Null as well when that phone was signed out. */
  byId(id: string): Promise<PushSubRow | null>;
  /** Upsert by device; at most `maxSubsPerMember` rows survive per member. False, and nothing kept, when the device is signed out by now. */
  put(row: PushSubRow): Promise<boolean>;
  sent(id: string, now: number): Promise<void>;
  /** The push service refused this row; it goes after `maxFails` refusals in a row. */
  failed(id: string): Promise<void>;
  backOff(id: string, until: number): Promise<void>;
  drop(id: string): Promise<void>;
  dropDevice(deviceId: string): Promise<void>;
  dropMember(spaceId: string, memberId: string): Promise<void>;
  dropSpace(spaceId: string): Promise<void>;
}

/** A subscription is worth what its sign-in is worth: the Worker's own `devices` table decides, whatever else went wrong. */
const SIGNED_IN = 'EXISTS (SELECT 1 FROM devices WHERE devices.token_hash = push_subscriptions.device_id)';

/** The table is server/push_subscriptions.sql, applied as a D1 migration. */
export function d1Subs(db: D1Like): SubStore {
  const run = async (q: string, ...v: SqlValue[]): Promise<void> => {
    await db.prepare(q).bind(...v).run();
  };
  const all = async (q: string, ...v: SqlValue[]): Promise<PushSubRow[]> => (await db.prepare(q).bind(...v).all()).results as PushSubRow[];
  const of: SubStore['of'] = (spaceId, memberId) =>
    all(`SELECT * FROM push_subscriptions WHERE space_id = ? AND member_id = ? AND ${SIGNED_IN} ORDER BY updated_at DESC, id`, spaceId, memberId);
  const drop: SubStore['drop'] = (id) => run('DELETE FROM push_subscriptions WHERE id = ?', id);
  return {
    of,
    byId: async (id) => (await all(`SELECT * FROM push_subscriptions WHERE id = ? AND ${SIGNED_IN}`, id))[0] ?? null,
    async put(r) {
      // Each statement asks again whether the device is signed in: a sign-out may have overtaken this request.
      const signedIn = 'EXISTS (SELECT 1 FROM devices WHERE token_hash = ?)';
      await run(`DELETE FROM push_subscriptions WHERE endpoint = ? AND device_id <> ? AND ${signedIn}`, r.endpoint, r.device_id, r.device_id);
      const kept = await all(
        `INSERT INTO push_subscriptions (id, space_id, member_id, device_id, endpoint, p256dh, auth, platform, tz, created_at, updated_at, last_ok_at, fail_count, backoff_until)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, NULL WHERE ${signedIn}
         ON CONFLICT (device_id) DO UPDATE SET space_id = excluded.space_id, member_id = excluded.member_id, endpoint = excluded.endpoint,
           p256dh = excluded.p256dh, auth = excluded.auth, platform = excluded.platform, tz = excluded.tz, updated_at = excluded.updated_at,
           fail_count = 0, backoff_until = NULL
         RETURNING *`,
        r.id, r.space_id, r.member_id, r.device_id, r.endpoint, r.p256dh, r.auth, r.platform, r.tz, r.created_at, r.updated_at, r.device_id,
      );
      if (kept.length === 0) return false;
      for (const old of (await of(r.space_id, r.member_id)).slice(PUSH_CONFIG.maxSubsPerMember)) await drop(old.id);
      return true;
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
