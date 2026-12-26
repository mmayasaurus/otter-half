// What the Logbook needs from the outside world, as plain interfaces: tests run two Logbooks on one fake server.
import type { DayKey, MemberId } from './types';

export interface KitDoc {
  id: string;
  data: unknown;
  createdBy?: string;
}

type Data = Record<string, unknown>;
export interface MergeOp {
  coll: string;
  id: string;
  patch: Data;
}

/** The part of the document SDK the kit uses. Plain writes are optimistic: visible in the cache in the same tick. */
export interface KitDb {
  get(coll: string, id: string): KitDoc | undefined;
  list(coll: string): readonly KitDoc[];
  load(coll: string): Promise<void>;
  merge(coll: string, id: string, patch: Data, opts?: { private?: boolean }): Promise<unknown>;
  mergeAll(ops: readonly MergeOp[]): Promise<unknown>;
  inc(coll: string, id: string, field: string, by: number): Promise<unknown>;
  subscribe(coll: string, cb: () => void): () => void;
}

export interface Who {
  me: MemberId;
  /** Members aboard in the order they joined: the same on both phones. */
  members: readonly MemberId[];
  names: Readonly<Record<MemberId, string>>;
  spaceId: string;
  raftName: string;
  createdAt: number;
}

export interface Pay {
  /** Idempotency: the same key pays once per Raft, ever. */
  key: string;
  reason: string;
  shells?: number;
  pearls?: number;
}
export interface Post {
  /** A predicate: the feed puts "You two" or the member's name in front. */
  line: string;
  icon: string;
  link: string;
  key: string;
  actor: 'raft' | 'me';
}
export interface Notice {
  tag: string;
  title: string;
  body: string;
  link: string;
}

/** Every call that leaves the kit (spec 11.5). */
export interface Ports {
  who(): Who | null;
  onWho(cb: () => void): () => void;
  now(): number;
  dayOf(ms: number): DayKey;
  newId(): string;
  pay(p: Pay): Promise<{ shells: number; duplicate: boolean }>;
  /** The same key takes the Shells once. */
  spend(shells: number, reason: string, key: string): Promise<'ok' | 'insufficient' | 'offline'>;
  /** Gives back what the spend with this key took, once. False when nothing was left to give back; rejects offline. */
  refund(key: string): Promise<boolean>;
  post(p: Post): Promise<unknown>;
  notice(n: Notice): Promise<unknown>;
  resolveNotice(tag: string): Promise<unknown>;
  /** Something failed that nobody has to act on; it is tried again on the next change. */
  report(what: string, error: unknown): void;
  /** Throw on programming mistakes (development) or only report them. */
  strict: boolean;
}

/** The platform's record of one module, reduced to what Keystones and numbers may read. */
export interface CoreRecord {
  plays: Record<MemberId, number>;
  wins: Record<MemberId, number>;
  best: Record<MemberId, number>;
  /** Wins against each other. */
  vsWins: Record<MemberId, number>;
  draws: number;
  /** Things finished with each other, any result. */
  together: number;
  /** Of those, the ones without a winner or loser: same team. */
  coop: number;
}

/** What only React hooks can tell; fed by <LogbookRuntime />. */
export interface Ambient {
  ready: boolean;
  togetherDays: number;
  bondLevel: number;
  toasts: boolean;
  open: { sets: boolean; keystones: boolean; firstSeason: boolean };
  core: Readonly<Record<string, CoreRecord>>;
  /** Treat pouches per member, from the shared ledger. */
  pouches: { sent: Readonly<Record<MemberId, number>>; opened: Readonly<Record<MemberId, number>> };
}

export const NO_AMBIENT: Ambient = {
  ready: false,
  togetherDays: 0,
  bondLevel: 0,
  toasts: true,
  open: { sets: false, keystones: false, firstSeason: false },
  core: {},
  pouches: { sent: {}, opened: {} },
};
