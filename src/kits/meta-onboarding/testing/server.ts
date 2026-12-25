// An in-memory Raft server for tests and the demo page: two seats, one live code, removal, documents with
// compare-and-set, rewards, notices and the Wake. It follows the identity contract of the spec (4.4 to 4.6).
import { generateTideCode, isTideCode, normalizeTideCode } from '../tideCode';
import type { MemberSetup, RaftMember, StoredDoc } from '../ports';
import type { JoinFailure, MemberId, RaftId, RaftPeek } from '../types';

export const HOUR = 3_600_000;
const CODE_TTL = 7 * 24 * HOUR;
const JOIN_LIMIT = 10;
const JOIN_WINDOW = 10 * 60_000;

export interface Row { data: object; private: boolean; createdBy: MemberId; sealed?: string; rev: number }
export interface GrantRow { key: string; sourceId: string; memberId: MemberId; shells: number; pearls: number; bondXp: number }
export interface NoticeRow { to: MemberId; from: MemberId; tag: string; kind: string; title: string; body?: string; link: string; sealed?: boolean; count: number }
export interface FeedRow { kind: string; line: string; by: MemberId; sourceId: string; weight: number }
export interface RaftRow {
  id: RaftId;
  name: string;
  createdAt: number;
  members: RaftMember[];
  confirmed?: MemberId;
  code?: { code: string; expiresAt: number };
  docs: Map<string, Map<string, Row>>;
  grants: GrantRow[];
  halves: Map<string, Set<MemberId>>;
  notices: NoticeRow[];
  feed: FeedRow[];
  stats: Record<string, number>;
  paw: { mine: Set<MemberId>; ever: Set<MemberId>; day: string };
  keys: Set<MemberId>;
}
export type Made<T, E extends string> = { ok: true; value: T } | { ok: false; reason: E };

const clone = <T,>(v: T): T => structuredClone(v);

/** RFC 7386 merge patch, as the document SDK does it. */
export function mergePatch(target: unknown, patch: unknown): unknown {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const base = target !== null && typeof target === 'object' && !Array.isArray(target) ? { ...(target as Record<string, unknown>) } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete base[key];
    else if (value !== undefined) base[key] = mergePatch(base[key], value);
  }
  return base;
}

export class FakeServer {
  now: number;
  rafts = new Map<RaftId, RaftRow>();
  /** Runs once in the middle of the next compare-and-set, to stage a race. */
  onNextCas: (() => void) | null = null;
  private codes = new Map<string, { raft: RaftId; expiresAt: number; end?: 'unknown' | 'full' }>();
  private attempts = new Map<string, { raft: RaftId; member: MemberId }>();
  private tries: number[] = [];
  private seq = 0;
  private listeners = new Set<() => void>();
  version = 0;

  constructor(opts: { now?: number } = {}) {
    this.now = opts.now ?? Date.UTC(2031, 4, 6, 10, 0);
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  touch(): void {
    this.version += 1;
    this.listeners.forEach((fn) => fn());
  }
  advance(ms: number): void {
    this.now += ms;
    this.touch();
  }
  id(prefix: string): string {
    this.seq += 1;
    return `${prefix}-${this.seq}`;
  }

  // ---- identity -------------------------------------------------------------------------------------------
  createRaft(name: string, me: MemberSetup): { raft: RaftId; member: MemberId } {
    const member = this.id('m');
    const id = this.id('raft');
    this.rafts.set(id, {
      id, name, createdAt: this.now, members: [{ id: member, ...clone(me) }], docs: new Map(), grants: [], halves: new Map(),
      notices: [], feed: [], stats: {}, paw: { mine: new Set(), ever: new Set(), day: '' }, keys: new Set(),
    });
    this.touch();
    return { raft: id, member };
  }
  mint(raftId: RaftId): Made<{ code: string; expiresAt: number }, 'full'> {
    const raft = this.must(raftId);
    if (raft.members.length > 1) return { ok: false, reason: 'full' };
    this.end(raft, 'unknown');
    const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
    let code = generateTideCode(random);
    while (this.codes.has(code)) code = generateTideCode(random);
    raft.code = { code, expiresAt: this.now + CODE_TTL };
    this.codes.set(code, { raft: raftId, expiresAt: raft.code.expiresAt });
    this.touch();
    return { ok: true, value: { ...raft.code } };
  }
  /** A dead code is remembered: a replaced one answers 'unknown', a used one 'full'. */
  private end(raft: RaftRow, answer: 'unknown' | 'full'): void {
    if (raft.code) {
      const row = this.codes.get(raft.code.code);
      if (row) row.end = answer;
    }
    delete raft.code;
  }
  private limited(): boolean {
    this.tries = this.tries.filter((at) => at > this.now - JOIN_WINDOW);
    if (this.tries.length >= JOIN_LIMIT) return true;
    this.tries.push(this.now);
    return false;
  }
  retryAt(): number | undefined {
    return this.tries.length >= JOIN_LIMIT ? this.tries[0] + JOIN_WINDOW : undefined;
  }
  private look(input: string): Made<RaftRow, JoinFailure> {
    const code = normalizeTideCode(input);
    const row = isTideCode(code) ? this.codes.get(code) : undefined;
    if (!row) return { ok: false, reason: 'unknown' };
    const raft = this.rafts.get(row.raft);
    if (row.end || !raft) return { ok: false, reason: row.end ?? 'unknown' };
    if (raft.members.length > 1) return { ok: false, reason: 'full' };
    if (row.expiresAt <= this.now) return { ok: false, reason: 'expired' };
    return { ok: true, value: raft };
  }
  peek(input: string): Made<RaftPeek, JoinFailure> {
    if (this.limited()) return { ok: false, reason: 'slow-down' };
    const found = this.look(input);
    if (!found.ok) return found;
    const { name, color, otter } = found.value.members[0];
    return { ok: true, value: { raftName: found.value.name, inviter: { name, color, otter: clone(otter) }, expiresAt: found.value.code?.expiresAt ?? 0 } };
  }
  /** The check, the insert and the end of the code happen in one step, so a Raft can never hold three. */
  join(input: string, me: MemberSetup, attemptId: string): Made<{ raft: RaftId; member: MemberId }, JoinFailure> {
    const before = this.attempts.get(attemptId);
    if (before && this.rafts.get(before.raft)?.members.some((m) => m.id === before.member)) return { ok: true, value: before };
    if (this.limited()) return { ok: false, reason: 'slow-down' };
    const found = this.look(input);
    if (!found.ok) return found;
    const member = this.id('m');
    found.value.members.push({ id: member, ...clone(me) });
    this.end(found.value, 'full');
    const made = { raft: found.value.id, member };
    this.attempts.set(attemptId, made);
    this.touch();
    return { ok: true, value: made };
  }
  confirm(raftId: RaftId, member: MemberId): Made<undefined, 'gone'> {
    const raft = this.rafts.get(raftId);
    if (!raft?.members.some((m) => m.id === member)) return { ok: false, reason: 'gone' };
    raft.confirmed = member;
    this.touch();
    return { ok: true, value: undefined };
  }
  remove(raftId: RaftId, member: MemberId): Made<undefined, 'already-confirmed' | 'gone'> {
    const raft = this.rafts.get(raftId);
    if (!raft?.members.some((m) => m.id === member)) return { ok: false, reason: 'gone' };
    if (raft.confirmed === member) return { ok: false, reason: 'already-confirmed' };
    raft.members = raft.members.filter((m) => m.id !== member);
    this.touch();
    return { ok: true, value: undefined };
  }
  /** What the neighbour's Paw Hold does when somebody holds. */
  holdPaw(raftId: RaftId, member: MemberId): void {
    const paw = this.rafts.get(raftId)?.paw;
    paw?.mine.add(member);
    paw?.ever.add(member);
    this.touch();
  }

  dissolve(raftId: RaftId): void {
    const raft = this.rafts.get(raftId);
    if (raft) this.end(raft, 'unknown');
    this.rafts.delete(raftId);
    this.touch();
  }
  must(id: RaftId): RaftRow {
    const raft = this.rafts.get(id);
    if (!raft) throw new Error(`no Raft ${id}`);
    return raft;
  }

  // ---- documents ------------------------------------------------------------------------------------------
  row(raftId: RaftId, coll: string, id: string): Row | undefined {
    return this.rafts.get(raftId)?.docs.get(coll)?.get(id);
  }
  list(raftId: RaftId, coll: string, viewer: MemberId): StoredDoc<object>[] {
    return [...(this.rafts.get(raftId)?.docs.get(coll) ?? [])]
      .filter(([, row]) => !row.private || row.createdBy === viewer)
      .map(([id, row]) => (row.sealed && row.createdBy !== viewer
        ? { id, data: null as unknown as object, private: false, createdBy: row.createdBy, locked: true }
        : { id, data: row.data, private: row.private || row.sealed !== undefined, createdBy: row.createdBy }));
  }
  put(raftId: RaftId, coll: string, id: string, data: object, by: MemberId, opts: { private?: boolean; sealed?: string } = {}): void {
    const raft = this.must(raftId);
    const table = raft.docs.get(coll) ?? new Map<string, Row>();
    raft.docs.set(coll, table);
    const old = table.get(id);
    table.set(id, { data: clone(data), private: old?.private ?? opts.private ?? false, sealed: old ? old.sealed : opts.sealed, createdBy: old?.createdBy ?? by, rev: (old?.rev ?? 0) + 1 });
    // The second sealed document with the same key opens them all, for good.
    const key = opts.sealed;
    const group = [...table.values()].filter((row) => key !== undefined && row.sealed === key);
    if (new Set(group.map((row) => row.createdBy)).size > 1) group.forEach((row) => { delete row.sealed; });
    this.touch();
  }
  drop(raftId: RaftId, coll: string, id: string): void {
    this.rafts.get(raftId)?.docs.get(coll)?.delete(id);
    this.touch();
  }
  cas(raftId: RaftId, coll: string, id: string, by: MemberId, fn: (cur: object | undefined) => object | undefined): void {
    for (;;) {
      const row = this.row(raftId, coll, id);
      const next = fn(row ? clone(row.data) : undefined);
      const race = this.onNextCas;
      this.onNextCas = null;
      race?.();
      if (next === undefined) return;
      if (this.row(raftId, coll, id)?.rev !== row?.rev) continue;
      this.put(raftId, coll, id, next, by);
      return;
    }
  }
}
