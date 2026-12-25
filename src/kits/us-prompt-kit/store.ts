// The kit's data: collection names, lazy content, one shared snapshot of everything a deal depends on, and the
// few write helpers the hooks share. Everything here reads the local cache; nothing waits for the network.
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Doc, Member } from '@/core/sdk';
import { db, now, session, useConnection } from '@/core/sdk';
import { day } from '@/core/services';
import { effectiveDepth, toDial, topicsOn } from './consent';
import type { SwitchMap } from './consent';
import type { PackDef } from './content';
import { PACKS, loadPack, packIdsFor, packOfPromptId } from './content';
import { customAsPrompt, firstWeekEnd } from './dealer';
import type { Pool } from './dealer';
import type { CustomPrompt, DealInput, DialDepth, MemberId, Prompt, PromptWho, TopicTag } from './types';
import { ALL_TOPICS } from './types';

export const COLL = {
  dials: 'us-prompt-kit.dials',
  switches: 'us-prompt-kit.switches',
  mutes: 'us-prompt-kit.mutes',
  seen: 'us-prompt-kit.seen',
  retired: 'us-prompt-kit.retired',
  custom: 'us-prompt-kit.custom',
} as const;
const NAMES = Object.values(COLL);

export interface DialDoc { depth: DialDepth; at: number }
export interface SwitchesDoc { on: SwitchMap; at: number }
export interface MutesDoc { tags: Partial<Record<TopicTag, true>> }
export interface SeenDoc { at: number; kind: 'shown' | 'passed'; scope: string }
export interface RetiredDoc { at: number; text: string }
export interface CustomDoc {
  text: string; by: MemberId; for: PromptWho; depth: DialDepth; topics: TopicTag[];
  createdAt: number; usedAt?: number; usedSlot?: string; passedAt?: number; deletedAt?: number;
}

/** For fire-and-forget writes: a refusal here is a programming mistake, so it is reported instead of swallowed. */
export function report(what: string): (e: unknown) => void {
  return (e) => console.error(`[us-prompt-kit] ${what} failed`, e);
}

// ── content ──────────────────────────────────────────────────────────────────

const packs = new Map<string, PackDef>();
const packLoads = new Map<string, Promise<void>>();
const promptById = new Map<string, Prompt>();
const contentListeners = new Set<() => void>();
let contentVersion = 0;

function loadOne(id: string): Promise<void> {
  let job = packLoads.get(id);
  if (!job) {
    job = loadPack(id).then((def) => {
      if (!def) return;
      packs.set(id, def);
      for (const p of def.prompts) promptById.set(p.id, p);
      contentVersion += 1;
      contentListeners.forEach((fn) => fn());
    });
    packLoads.set(id, job);
    job.catch(() => packLoads.delete(id));                          // a failed chunk may be asked for again
  }
  return job;
}

/** Rejects when a content chunk cannot be fetched (offline before the first load). */
export async function loadContent(ids: readonly string[]): Promise<void> {
  await Promise.all(ids.map(loadOne));
}

export const contentLoaded = (ids: readonly string[]): boolean => ids.every((id) => packs.has(id));

export function poolOf(ids: readonly string[]): Pool {
  return { packs: PACKS, prompts: ids.flatMap((id) => packs.get(id)?.prompts ?? []) };
}

/** Keeps the chunks for `ids` loaded; `failed` is true while a chunk cannot be fetched. Retries when back online. */
export function useContent(ids: readonly string[]): { ready: boolean; failed: boolean } {
  const { online } = useConnection();
  const key = ids.join(',');
  const [failedKey, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useSyncExternalStore(subscribeContent, readContentVersion, readContentVersion);
  useEffect(() => {
    const wanted = key ? key.split(',') : [];
    if (contentLoaded(wanted)) return undefined;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    loadContent(wanted).catch(() => {
      if (!live) return;
      setFailed(key);
      timer = setTimeout(() => setAttempt((n) => n + 1), 15_000);
    });
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [key, online, attempt]);
  const ready = contentLoaded(ids);
  return { ready, failed: !ready && failedKey === key };
}

function subscribeContent(cb: () => void): () => void {
  contentListeners.add(cb);
  return () => contentListeners.delete(cb);
}
const readContentVersion = (): number => contentVersion;

// ── the shared snapshot ──────────────────────────────────────────────────────

export interface Kit {
  me: Member | null;
  partner: Member | null;
  members: readonly Member[];
  spaceId: string;
  /** every collection's local cache has been read, and it is not simply a brand-new phone's empty cache */
  ready: boolean;
  /** the server has been asked too (or could not be reached): safe to create new things */
  synced: boolean;
  myDial: DialDepth;
  effective: DialDepth;
  mySwitches: SwitchMap;
  topicsOn: TopicTag[];
  mutes: TopicTag[];
  seen: Record<string, SeenDoc>;
  retired: string[];
  custom: CustomPrompt[];               // undeleted
}

const GRACE_MS = 5000;                  // a server that does not answer is treated like no server
let loadKey = '';
let loadJob: Promise<void> = Promise.resolve();
let syncedKey = '';
const syncListeners = new Set<() => void>();

const sessionKey = (): string => {
  const s = session.get();
  return s.space && s.me ? `${s.space.id}:${s.me.id}` : '';
};

/** Resolves once `coll` has been read from the cache and the server has been asked, or after a short grace. */
export function loadSettled(coll: string): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, GRACE_MS);
    const done = (): void => {
      clearTimeout(timer);
      resolve();
    };
    db.load(coll).then(done, done);     // it rejects only when signed out: then there is nothing to wait for
  });
}

export function loadCollections(): Promise<void> {
  const key = sessionKey();
  if (key && key === loadKey) return loadJob;
  loadKey = key;
  loadJob = Promise.all(NAMES.map(loadSettled)).then(() => {
    if (sessionKey() !== key || !key) return;
    syncedKey = key;
    syncListeners.forEach((fn) => fn());
  });
  return loadJob;
}

export function subscribeKit(cb: () => void): () => void {
  void loadCollections();
  const offs = NAMES.map((name) => db.subscribe(name, cb));
  offs.push(session.subscribe(() => {
    void loadCollections();
    cb();
  }));
  syncListeners.add(cb);
  return () => {
    offs.forEach((off) => off());
    syncListeners.delete(cb);
  };
}

let cached: { parts: unknown[]; kit: Kit } | null = null;

/** The kit's state from the cache. The object keeps its identity until something in it changes. */
export function readKit(): Kit {
  const s = session.get();
  const lists = NAMES.map((name) => db.list(name));
  const cacheRead = NAMES.every((name) => !db.isLoading(name));
  const synced = syncedKey !== '' && syncedKey === sessionKey();
  const parts: unknown[] = [s, cacheRead, synced, ...lists];
  if (cached && cached.parts.length === parts.length && cached.parts.every((p, i) => p === parts[i])) return cached.kit;
  const kit = derive(s, lists, cacheRead, synced);
  cached = { parts, kit };
  return kit;
}

function derive(s: ReturnType<typeof session.get>, lists: Doc[][], cacheRead: boolean, synced: boolean): Kit {
  const [dials, switches, mutes, seenDocs, retired, custom] = lists as [
    Doc<DialDoc>[], Doc<SwitchesDoc>[], Doc<MutesDoc>[], Doc<SeenDoc>[], Doc<RetiredDoc>[], Doc<CustomDoc>[]];
  const { me, partner } = s;
  const of = <T>(docs: Doc<T>[], id: string | undefined): T | undefined => docs.find((d) => d.id === id)?.data ?? undefined;
  const myDial = toDial(of(dials, me?.id)?.depth);
  const mySwitches = of(switches, me?.id)?.on ?? {};
  const tags = of(mutes, me?.id)?.tags ?? {};
  const seen: Record<string, SeenDoc> = {};
  for (const d of seenDocs) if (d.data) seen[d.id] = d.data;
  return {
    me, partner, members: s.space?.members ?? [], spaceId: s.space?.id ?? '',
    ready: cacheRead && (synced || lists.some((l) => l.length > 0)),
    synced,
    myDial,
    effective: effectiveDepth(myDial, partner ? of(dials, partner.id)?.depth : null),
    mySwitches,
    topicsOn: topicsOn(mySwitches, partner ? of(switches, partner.id)?.on : null),
    mutes: ALL_TOPICS.filter((t) => tags[t] === true),
    seen,
    retired: retired.map((d) => d.id),
    custom: custom.filter((d) => d.data && !d.data.deletedAt).map((d) => asCustom(d.id, d.data)),
  };
}

export function asCustom(id: string, d: CustomDoc): CustomPrompt {
  return {
    id, text: d.text, by: d.by, for: d.for, depth: toDial(d.depth), topics: Array.isArray(d.topics) ? d.topics : [],
    createdAt: d.createdAt,
    ...(d.usedAt !== undefined ? { usedAt: d.usedAt } : {}),
    ...(d.usedSlot !== undefined ? { usedSlot: d.usedSlot } : {}),
    ...(d.passedAt !== undefined ? { passedAt: d.passedAt } : {}),
  };
}

export function useKit(): Kit {
  return useSyncExternalStore(subscribeKit, readKit, readKit);
}

/** Everything the pure dealer needs, right now. */
export function dealInput(kit: Kit, diveAgreed: boolean): DealInput {
  return {
    now: now(), today: day.today(), spaceId: kit.spaceId,
    firstWeekEnds: firstWeekEnd(kit.members.map((m) => day.key(m.joinedAt))),
    effective: kit.effective, topicsOn: kit.topicsOn, myMutes: kit.mutes, seen: kit.seen, retired: kit.retired,
    custom: kit.custom, diveAgreed,
  };
}

// ── prompts by id ────────────────────────────────────────────────────────────

/** A couple-written prompt I may read: mine, or one that has already been dealt. */
function customPrompt(id: string): Prompt | undefined {
  const kit = readKit();
  const c = kit.custom.find((x) => `cu.${x.id}` === id);
  return c && (c.by === kit.me?.id || c.usedAt !== undefined) ? customAsPrompt(c) : undefined;
}

export function getPrompt(id: string): Prompt | undefined {
  return id.startsWith('cu.') ? customPrompt(id) : promptById.get(id);
}

export async function loadPrompt(id: string): Promise<Prompt | undefined> {
  if (id.startsWith('cu.')) await loadCollections();
  else {
    const pack = packOfPromptId(id);
    if (!pack) return undefined;
    await loadContent([pack]);
  }
  return getPrompt(id);
}

export async function prepare(what: string | readonly string[]): Promise<void> {
  await Promise.all([loadContent(packIdsFor(what)), loadCollections()]);
}

// ── the seen log ─────────────────────────────────────────────────────────────

/** Writes one seen entry unless the log already says the same or something newer. */
export function recordSeen(id: string, at: number, kind: 'shown' | 'passed', scope: string): void {
  const cur = db.get<SeenDoc>(COLL.seen, id)?.data;
  if (cur && (cur.at > at || (cur.at === at && (cur.kind === kind || cur.kind === 'passed')))) return;
  db.set<SeenDoc>(COLL.seen, id, { at, kind, scope }).catch(report('writing the seen log'));
}
