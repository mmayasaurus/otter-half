// Topic fences and "leave out" kinds. THE ONLY FILE THAT TOUCHES fenceUnion (spec 2.4).
//
// Each member's choices live in a private document. The shared union maps every fenced topic to opaque marks,
// one per member who fences it, so each phone only ever adds or removes its own mark: no write of one partner
// can release a topic the other still fences. What leaves this file is my own choices, or an anonymous set.
import type { BatchOp } from '@/core/sdk';
import { AVOIDABLE, TOPICS } from '../constants';
import { hash32 } from '../hash';
import type { AvoidableNeed, Topic } from '../types';
import { whenCached, type Db } from './db';

export const FENCES = 'party-deck-kit.fences';
const UNION = 'party-deck-kit.fenceUnion';
const UNION_ID = 'u';

interface FenceDoc { topics?: Partial<Record<Topic, true>>; avoid?: Partial<Record<AvoidableNeed, true>> }
interface UnionDoc {
  t?: Partial<Record<string, Record<string, true>>>;
  n?: Partial<Record<string, Record<string, true>>>;
}

/** The collections whose changes affect dealing. */
export const FENCE_COLLECTIONS: readonly string[] = [FENCES, UNION];

export interface Self { spaceId: string; me: string }

/** Opaque, the same on all of a member's devices, computed and never explained anywhere it is stored. */
export function markOf({ spaceId, me }: Self): string {
  return hash32(`${spaceId}|${me}|fence`).toString(36) + hash32(`${me}|${spaceId}`).toString(36);
}

// ---- anonymous effects, for the engine ------------------------------------------------------------------------

function anonymous<T extends string>(entries: Partial<Record<string, Record<string, true>>> | undefined, known: readonly T[]): Set<T> {
  return new Set(known.filter((k) => Object.keys(entries?.[k] ?? {}).length > 0));
}

export function closedTopics(db: Db): Set<Topic> { return anonymous(db.get<UnionDoc>(UNION, UNION_ID)?.data?.t, TOPICS); }
export function closedKinds(db: Db): Set<AvoidableNeed> { return anonymous(db.get<UnionDoc>(UNION, UNION_ID)?.data?.n, AVOIDABLE); }

// ---- my own choices --------------------------------------------------------------------------------------------

export interface MyFences { topics: ReadonlySet<Topic>; avoids: ReadonlySet<AvoidableNeed> }

export function myFencesFrom(doc: FenceDoc | undefined): MyFences {
  return {
    topics: new Set(TOPICS.filter((t) => doc?.topics?.[t] === true)),
    avoids: new Set(AVOIDABLE.filter((n) => doc?.avoid?.[n] === true)),
  };
}

export function readMyFences(db: Db, me: string): MyFences { return myFencesFrom(db.get<FenceDoc>(FENCES, me)?.data); }

/** Merges into my fences ALWAYS carry private: a merge creates a missing document, and a shared one would leak. */
function mine(me: string, patch: { [key: string]: Record<string, true | null> }): BatchOp {
  return { op: 'merge', coll: FENCES, id: me, patch, opts: { private: true } };
}

function union(patch: { [key: string]: { [topic: string]: Record<string, true | null> } }): BatchOp {
  return { op: 'merge', coll: UNION, id: UNION_ID, patch };
}

export function setFence(db: Db, self: Self, topic: Topic, on: boolean): Promise<void> {
  const value = on ? true as const : null;
  return db.batch([mine(self.me, { topics: { [topic]: value } }), union({ t: { [topic]: { [markOf(self)]: value } } })]);
}

export function setAvoid(db: Db, self: Self, need: AvoidableNeed, on: boolean): Promise<void> {
  const value = on ? true as const : null;
  return db.batch([mine(self.me, { avoid: { [need]: value } }), union({ n: { [need]: { [markOf(self)]: value } } })]);
}

// ---- reconciler -------------------------------------------------------------------------------------------------

/** The writes that bring my mark in the union back in line with my private document. Never touches other marks. */
export function reconcileOps(db: Db, self: Self): BatchOp[] {
  const own = db.get<FenceDoc>(FENCES, self.me);
  const shared = db.get<UnionDoc>(UNION, UNION_ID);
  // No private document means "not here yet" as easily as "never fenced anything": then nothing is touched, so a
  // new device can never release a fence it has not heard about. A write in flight settles by itself.
  if (!own?.data || own.pending || shared?.pending) return [];
  const mark = markOf(self);
  const my = myFencesFrom(own.data);
  const diff = (key: 't' | 'n', known: readonly string[], wanted: ReadonlySet<string>) => {
    const patch: Record<string, Record<string, true | null>> = {};
    for (const k of known) {
      const has = shared?.data?.[key]?.[k]?.[mark] === true;
      if (has !== wanted.has(k)) patch[k] = { [mark]: wanted.has(k) ? true : null };
    }
    return Object.keys(patch).length ? { [key]: patch } : null;
  };
  const patch = { ...diff('t', TOPICS, my.topics), ...diff('n', AVOIDABLE, my.avoids) };
  return Object.keys(patch).length ? [union(patch)] : [];
}

const running = new WeakMap<Db, Map<string, { users: number; stop: () => void }>>();

/** Keeps my mark in the union correct while anything of the kit is mounted. Reference counted; returns a stop
 *  function. It compares only what was loaded while online, and only once both documents have been quiet for
 *  `quietMs`: after a reconnect one of them can arrive a moment before the other. */
export function keepReconciled(db: Db, self: Self, isOnline: () => boolean, quietMs = 1500): () => void {
  let byMember = running.get(db);
  if (!byMember) running.set(db, (byMember = new Map()));
  const key = `${self.spaceId}|${self.me}`;
  let entry = byMember.get(key);
  if (!entry) {
    let stopped = false;
    let fresh = false;
    const offs: (() => void)[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      if (stopped || !fresh) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (stopped || !isOnline()) return;
        const ops = reconcileOps(db, self);
        if (ops.length) void db.batch(ops);
      }, quietMs);
    };
    const start = async () => {
      const online = isOnline();
      await Promise.all(FENCE_COLLECTIONS.map((c) => db.load(c)));
      await whenCached(db, FENCE_COLLECTIONS);
      fresh = online && isOnline();
      run();
    };
    for (const c of FENCE_COLLECTIONS) offs.push(db.subscribe(c, run));
    void start();
    entry = { users: 0, stop: () => { stopped = true; clearTimeout(timer); offs.forEach((off) => off()); } };
    byMember.set(key, entry);
  }
  entry.users++;
  const current = entry;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--current.users === 0) { current.stop(); byMember.delete(key); }
  };
}
