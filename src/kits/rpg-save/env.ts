// What the kit needs from the outside world. All logic takes an Env; index.ts builds one kit from the real one.
import type { BatchOp, Doc, Json, WriteOpts } from '@/core/sdk';
import type { CallingId, ContentIndex, Id, MemberId, StandingOrders } from '@/kits/rpg-engine';
import type { RpgPlatform } from './port';

/** The part of `@/core/sdk`'s `db` this kit uses. */
export interface DbLike {
  get<T = unknown>(coll: string, id: string): Doc<T> | undefined;
  list<T = unknown>(coll: string): Doc<T>[];
  isLoading(coll: string): boolean;
  load(coll: string): Promise<void>;
  set<T = unknown>(coll: string, id: string, data: T, opts?: WriteOpts): Promise<unknown>;
  merge(coll: string, id: string, patch: unknown, opts?: WriteOpts): Promise<unknown>;
  inc(coll: string, id: string, field: string, by: number): Promise<unknown>;
  del(coll: string, id: string, opts?: WriteOpts): Promise<void>;
  batch(ops: BatchOp[]): Promise<void>;
  subscribe(coll: string, cb: () => void): () => void;
}

/** The partner, right now. Never holds when they were last seen. */
export interface PartnerPresence { online: boolean; state: Record<string, Json> }

export interface Person { id: MemberId; name: string }

export interface Crew {
  me: Person | null;
  partner: Person | null;
}

export interface ChapterInfo { id: Id; index: number; regionId: Id; available: boolean }

export interface ContentPort {
  contentV: number;
  chapters: readonly ChapterInfo[];
  /** The loaded index, or undefined while it is on its way. */
  get(): ContentIndex | undefined;
  /** Loads the core and these chapters; the result is what `get` returns from then on. */
  load(chapterIds: readonly Id[]): Promise<ContentIndex>;
  subscribe(cb: () => void): () => void;
  knownSkillsAt(c: ContentIndex, calling: CallingId, level: number, path?: Id): Id[];
  defaultLoadout(c: ContentIndex, calling: CallingId, level: number, path?: Id): Id[];
  defaultOrders(c: ContentIndex, calling: CallingId, level: number): StandingOrders;
}

export interface Env {
  db: DbLike;
  now(): number;
  newId(): string;
  crew(): Crew;
  onCrew(cb: () => void): () => void;
  presence: {
    partner(): PartnerPresence;
    subscribe(cb: () => void): () => void;
    /** Merges into my presence state; null removes a key. */
    set(patch: Record<string, Json>): void;
  };
  online(): boolean;
  onOnline(cb: () => void): () => void;
  /** Runs `fn` once after `ms`; returns a cancel function. */
  after(ms: number, fn: () => void): () => void;
  port: RpgPlatform;
  content: ContentPort;
  /** Device-local text storage that never throws. */
  device: { get(key: string): string | null; set(key: string, value: string): void };
}

export const sleep = (env: Env, ms: number): Promise<void> => new Promise((resolve) => { env.after(ms, resolve); });
