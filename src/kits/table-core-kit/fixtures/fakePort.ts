// Two phones and a server in memory, behind the same TablePort the app uses. Follows the SDK's contract closely:
// plain writes show at once and are queued while offline; an `ifRev` write shows at once, needs the server, and is
// rolled back with the partner's document when it conflicts; a batch is all or nothing; private documents never
// reach the other phone. The clock is the test's.
import { ConflictError, OfflineError } from '@/core/sdk/types';
import { vi } from 'vitest';
import type { BatchOp, Doc, Member, PortNotice, TablePort } from '../port';
import type { Payout, StatLine } from '../results.logic';

type Any = Record<string, unknown>;
type Row = Doc<any>;

const clone = <T,>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

/** JSON merge patch: null removes, objects merge, everything else replaces. */
function patchInto(target: unknown, patch: unknown): unknown {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) return patch;
  const out: Any = typeof target === 'object' && target !== null && !Array.isArray(target) ? { ...(target as Any) } : {};
  for (const [k, v] of Object.entries(patch as Any)) {
    if (v === undefined) continue;
    if (v === null) delete out[k];
    else out[k] = patchInto(out[k], v);
  }
  return out;
}

const keyOf = (coll: string, id: string): string => `${coll}/${id}`;

/** As long as the SDK waits for the answer to a compare-and-set write. */
const CAS_TIMEOUT_MS = 10_000;

export class FakeServer {
  rows = new Map<string, Row>();
  phones: FakePhone[] = [];
  /** Milliseconds one way. */
  latency = 5;
  inbox = new Map<string, PortNotice & { to: string }>();
  sent: (PortNotice & { to: string })[] = [];
  grants = new Map<string, Payout>();
  plays = new Map<string, StatLine & { by: string }>();
  feed = new Map<string, string>();
  members: Member[] = [
    { id: 'm-sam', name: 'Sam', color: '#4f8a8b', otter: {} as Member['otter'], joinedAt: 1 },
    { id: 'm-robin', name: 'Robin', color: '#c96f4a', otter: {} as Member['otter'], joinedAt: 2 },
  ];

  phone(memberId: string): FakePhone {
    const phone = new FakePhone(this, memberId);
    this.phones.push(phone);
    return phone;
  }

  doc<T = any>(coll: string, id: string): T | undefined {
    return this.rows.get(keyOf(coll, id))?.data as T | undefined;
  }

  all<T = any>(coll: string): T[] {
    return [...this.rows.values()].filter((r) => r.coll === coll).map((r) => r.data as T);
  }

  /** Applies a batch or nothing. Returns the documents it touched; null marks a conflict. */
  apply(ops: BatchOp[], by: string): string[] | null {
    for (const op of ops) {
      const ifRev = 'opts' in op ? op.opts?.ifRev : undefined;
      if (ifRev !== undefined && (this.rows.get(keyOf(op.coll, op.id))?.rev ?? 0) !== ifRev) return null;
    }
    const touched: string[] = [];
    for (const op of ops) {
      const key = keyOf(op.coll, op.id);
      touched.push(key);
      const next = applyOp(this.rows.get(key), op, by, Date.now());
      if (next) this.rows.set(key, { ...next, rev: (this.rows.get(key)?.rev ?? 0) + 1, pending: false });
      else this.rows.delete(key);
    }
    return touched;
  }

  broadcast(keys: string[], except?: FakePhone): void {
    for (const phone of this.phones) if (phone !== except) phone.receive(keys);
  }
}

function applyOp(old: Row | undefined, op: BatchOp, by: string, at: number): Row | null {
  if (op.op === 'del') return null;
  const base: Row =
    old ?? ({ coll: op.coll, id: op.id, rev: 0, data: {}, createdAt: at, createdBy: by, updatedAt: at, updatedBy: by, private: false, locked: false, pending: true } as Row);
  let data: unknown;
  if (op.op === 'set') data = clone(op.data);
  else if (op.op === 'merge') data = patchInto(base.data, clone(op.patch));
  else data = { ...base.data, [op.field]: (Number(base.data?.[op.field]) || 0) + op.by };
  const secret = !old && op.op !== 'inc' && op.opts?.private === true;
  return { ...base, data, updatedAt: at, updatedBy: by, private: base.private || secret };
}

interface Write {
  ops: BatchOp[];
  cas: boolean;
  resolve(): void;
  reject(err: Error): void;
}

export class FakePhone implements TablePort {
  private confirmed = new Map<string, Row>();
  private queue: Write[] = [];
  private view = new Map<string, Row>();
  private lists = new Map<string, Row[]>();
  private subs = new Map<string, Set<() => void>>();
  private envSubs = new Set<() => void>();
  private channels = new Map<string, Set<(msg: unknown, from: string) => void>>();
  private sending = false;
  private line: 'open' | 'opening' | 'gone' = 'open';
  private presence: Record<string, unknown> = {};
  /** Test hook: runs once on the server just before this phone's next compare-and-set arrives. */
  beforeCas: (() => void) | null = null;
  /** Test hook: the next compare-and-set reaches the server, but its answer never comes back. */
  loseAnswer = false;
  /** Test hook: every read of the server's list fails. */
  deaf = false;
  batches = 0;

  constructor(readonly server: FakeServer, readonly memberId: string) {}

  // ---- switches for tests

  setOnline(on: boolean): void {
    this.setLine(on ? 'open' : 'gone');
  }

  /** 'opening': the phone has a network, but its socket is still on the way. Writes wait for it, like the SDK's. */
  setLine(line: 'open' | 'opening' | 'gone'): void {
    this.line = line;
    if (line === 'open') {
      this.catchUp();
      void this.pump();
    }
    for (const phone of this.server.phones) phone.env();
  }

  private catchUp(): void {
    this.confirmed = new Map([...this.server.rows].filter(([, r]) => this.maySee(r)));
    this.rebuild();
  }

  get isOpen(): boolean {
    return this.line === 'open';
  }

  private env(): void {
    for (const cb of [...this.envSubs]) cb();
  }

  private maySee(r: Row): boolean {
    return !r.private || r.createdBy === this.memberId;
  }

  receive(keys: string[]): void {
    if (!this.isOpen) return;
    for (const key of keys) {
      const row = this.server.rows.get(key);
      if (row && this.maySee(row)) this.confirmed.set(key, row);
      else this.confirmed.delete(key);
    }
    this.rebuild();
  }

  /** The cache is what the server confirmed with my queued writes on top. */
  private rebuild(): void {
    const next = new Map(this.confirmed);
    for (const w of this.queue) {
      for (const op of w.ops) {
        const key = keyOf(op.coll, op.id);
        const row = applyOp(next.get(key), op, this.memberId, Date.now());
        if (row) next.set(key, { ...row, pending: true });
        else next.delete(key);
      }
    }
    const changed = new Set<string>();
    for (const [key, row] of next) {
      const old = this.view.get(key);
      if (old && old.rev === row.rev && old.pending === row.pending && JSON.stringify(old.data) === JSON.stringify(row.data)) next.set(key, old);
      else changed.add(row.coll);
    }
    for (const [key, row] of this.view) if (!next.has(key)) changed.add(row.coll);
    this.view = next;
    for (const coll of changed) this.lists.delete(coll);
    for (const coll of changed) for (const cb of [...(this.subs.get(coll) ?? [])]) cb();
  }

  private write(ops: BatchOp[]): Promise<void> {
    const cas = ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined);
    if (cas && this.line === 'gone') return Promise.reject(new OfflineError('offline'));
    this.batches += 1;
    return new Promise((resolve, reject) => {
      const w: Write = { ops: clone(ops), cas, resolve, reject };
      this.queue.push(w);
      this.rebuild();
      if (cas) setTimeout(() => this.expire(w), CAS_TIMEOUT_MS);
      if (!cas) resolve(); // queued on this phone is as good as done
      void this.pump();
    });
  }

  private expire(w: Write): void {
    const at = this.queue.indexOf(w);
    if (at < 0) return;
    this.queue.splice(at, 1);
    this.rebuild();
    w.reject(new OfflineError('no answer'));
  }

  private async pump(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    try {
      while (this.queue.length && this.isOpen) {
        const w = this.queue[0]!;
        await new Promise((r) => setTimeout(r, this.server.latency));
        if (this.queue[0] !== w) continue;
        if (!this.isOpen) {
          if (w.cas) {
            this.queue.shift();
            this.rebuild();
            w.reject(new OfflineError('offline'));
          }
          break;
        }
        if (w.cas && this.beforeCas) {
          const hook = this.beforeCas;
          this.beforeCas = null;
          hook();
        }
        const touched = this.server.apply(w.ops, this.memberId);
        if (w.cas && this.loseAnswer) {
          this.loseAnswer = false;
          if (touched) this.server.broadcast(touched, this);
          this.setLine('opening'); // the connection broke before the answer
          this.expire(w);
          break;
        }
        this.queue.shift();
        this.receive(touched ?? w.ops.map((op) => keyOf(op.coll, op.id)));
        if (touched) {
          this.server.broadcast(touched, this);
          w.resolve();
        } else w.reject(new ConflictError());
      }
    } finally {
      this.sending = false;
    }
  }

  // ---- TablePort

  me = (): Member | null => this.server.members.find((m) => m.id === this.memberId) ?? null;
  partner = (): Member | null => this.server.members.find((m) => m.id !== this.memberId) ?? null;
  members = (): Member[] => this.server.members;
  online = (): boolean => this.line !== 'gone';
  connected = (): boolean => this.isOpen;
  reachable = (): boolean => this.line !== 'gone';
  partnerPresence = (): { online: boolean; state: Record<string, unknown> } => {
    const other = this.server.phones.find((p) => p.memberId !== this.memberId);
    return other?.isOpen ? { online: true, state: other.presence } : { online: false, state: {} };
  };
  subscribeEnv = (cb: () => void): (() => void) => {
    this.envSubs.add(cb);
    return () => this.envSubs.delete(cb);
  };
  now = (): number => Date.now();
  private ids = 0;
  newId = (): string => `id${this.memberId.slice(2, 4)}${++this.ids}`;
  get = <T,>(coll: string, id: string): Doc<T> | undefined => this.view.get(keyOf(coll, id)) as Doc<T> | undefined;
  list = <T,>(coll: string): Doc<T>[] => {
    let rows = this.lists.get(coll);
    if (!rows) this.lists.set(coll, (rows = [...this.view.values()].filter((r) => r.coll === coll)));
    return rows as Doc<T>[];
  };
  isLoading = (): boolean => false;
  load = (): Promise<void> => Promise.resolve();
  /** Works over plain requests, so also while the socket is still opening. */
  refresh = async (): Promise<boolean> => {
    await new Promise((r) => setTimeout(r, this.server.latency));
    if (this.line === 'gone' || this.deaf) return false;
    this.catchUp();
    return true;
  };
  subscribe = (coll: string, cb: () => void): (() => void) => {
    let set = this.subs.get(coll);
    if (!set) this.subs.set(coll, (set = new Set()));
    set.add(cb);
    return () => set.delete(cb);
  };
  batch = (ops: BatchOp[]): Promise<void> => this.write(ops);
  set = (coll: string, id: string, data: unknown, opts?: { private?: boolean }): Promise<void> =>
    this.write([{ op: 'set', coll, id, data: data as never, ...(opts ? { opts } : {}) }]);
  merge = (coll: string, id: string, patch: unknown): Promise<void> => this.write([{ op: 'merge', coll, id, patch: patch as never }]);
  notifyPartner = (n: PortNotice): Promise<void> => {
    const to = this.partner()!.id;
    this.server.sent.push({ ...n, to });
    this.server.inbox.set(`${to}|${n.key}`, { ...n, to });
    return Promise.resolve();
  };
  clearNotice = (key: string, who?: 'me'): Promise<void> => {
    for (const m of this.server.members) if (!who || m.id === this.me()!.id) this.server.inbox.delete(`${m.id}|${key}`);
    return Promise.resolve();
  };
  grant = (p: Payout): Promise<void> => {
    if (!this.server.grants.has(p.key)) this.server.grants.set(p.key, p);
    return Promise.resolve();
  };
  recordStats = (s: StatLine): Promise<boolean> => {
    const key = `${this.memberId}|${s.key}`;
    if (this.server.plays.has(key)) return Promise.resolve(false);
    this.server.plays.set(key, { ...s, by: this.memberId });
    return Promise.resolve(true);
  };
  post = (p: { key: string; text: string }): Promise<void> => {
    if (!this.server.feed.has(p.key)) this.server.feed.set(p.key, p.text);
    return Promise.resolve();
  };
  setPresence = (state: Record<string, unknown>): void => {
    this.presence = patchInto(this.presence, state) as Record<string, unknown>;
    for (const phone of this.server.phones) if (phone !== this) phone.env();
  };
  channel = (name: string): { send(msg: unknown): void; on(cb: (msg: unknown, from: string) => void): () => void } => ({
    send: (msg) => {
      for (const phone of this.server.phones) {
        if (phone === this || !phone.isOpen || !this.isOpen) continue;
        for (const cb of [...(phone.channels.get(name) ?? [])]) cb(clone(msg), this.memberId);
      }
    },
    on: (cb) => {
      let set = this.channels.get(name);
      if (!set) this.channels.set(name, (set = new Set()));
      set.add(cb);
      return () => set.delete(cb);
    },
  });
  link = (game: string, sub: string): string => `/f/${game}/${sub}`;
  today = (): string => new Date(Date.now()).toISOString().slice(0, 10);
  isConflict = (err: unknown): boolean => err instanceof ConflictError;
  isOffline = (err: unknown): boolean => err instanceof OfflineError;
}

/** Lets timers and promises run for `ms` of fake time. */
export const pass = (ms = 100): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
