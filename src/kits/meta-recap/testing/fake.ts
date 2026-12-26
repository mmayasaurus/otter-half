// Two phones, one Raft, a manual clock and no network: for the unit tests and the demo page. Never imported by app
// code. The documents behave like the SDK (compare-and-set needs the server, merges queue at sea, private documents
// stay with their owner) and the services like the kits behind the facades (idempotent by source, tag and card id).
import type { DayKey, DayMark, KeepsakeCard, MemberId, RecapFeedItem, ReactionId } from '../types';
import { addDays, utcMidnight } from '../logic/dates';
import type { CreateResult, Platform, Receipt, Services, StoredDoc, Who } from '../port';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
interface ServerDoc {
  rev: number;
  data: Json;
  owner: MemberId | null;
}
const isObject = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
const plain = <T>(v: T): Json => JSON.parse(JSON.stringify(v)) as Json;

export function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];
    else out[key] = mergePatch(out[key], value);
  }
  return out;
}

export interface FakeRaftOptions {
  raftId?: string;
  members?: { id: MemberId; name: string; joinedAt?: number; zoneHours?: number }[];
  createdAt?: number;
  now?: number;
}

export function createFakeRaft(opts: FakeRaftOptions = {}) {
  const createdAt = opts.createdAt ?? Date.UTC(2026, 10, 1, 12);
  const members = (opts.members ?? [{ id: 'm-ana', name: 'Ana' }, { id: 'm-bo', name: 'Bo' }])
    .map((m) => ({ zoneHours: 0, joinedAt: createdAt, ...m }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const clock = { now: opts.now ?? createdAt };
  const docs = new Map<string, ServerDoc>();
  const revs = new Map<string, number>();
  const phones: { deliver(key: string): void }[] = [];
  const commit = (key: string, data: Json, owner: MemberId | null): void => {
    const rev = (revs.get(key) ?? 0) + 1;
    revs.set(key, rev);
    docs.set(key, { rev, data, owner: docs.get(key)?.owner ?? owner });
    phones.forEach((phone) => phone.deliver(key));
  };

  const raft = {
    clock,
    docs,
    feed: [] as RecapFeedItem[],
    marks: new Map<DayKey, DayMark>(),
    stats: new Map<string, number>(),
    grants: new Map<string, Receipt & { by: MemberId; key: string }>(),
    cards: new Map<string, KeepsakeCard>(),
    /** Pages put away in the Logbook. */
    tucked: new Set<string>(),
    posts: new Map<string, { kind: string; line: string }>(),
    notices: new Map<string, { kind: string; title: string; to: MemberId; resolved: boolean }>(),
    toasts: [] as { to: MemberId; title: string }[],
    advance(ms: number): void {
      clock.now += ms;
    },
    advanceDays(n: number): void {
      clock.now += n * 86_400_000;
    },
    /** Add a line to the Wake. */
    wake(item: Partial<RecapFeedItem> & { id: string; at: number }): void {
      const actorIds = item.actorIds ?? [];
      raft.feed.push({
        kind: 'play.finish', moduleId: 'table-fake', line: '{actors} finished a round', count: 1, weight: 1,
        raft: actorIds.length === 0, reactions: {} as Record<MemberId, ReactionId>, gated: false, ...item, actorIds,
      });
    },
    doc: <T>(coll: string, id: string): T | undefined => docs.get(`${coll}/${id}`)?.data as T | undefined,
    phone,
  };

  function phone(me: MemberId) {
    const cache = new Map<string, ServerDoc>();
    const queue: { key: string; patch: Json; owner: MemberId | null }[] = [];
    const subs = new Map<string, Set<() => void>>();
    const watchers = new Set<() => void>();
    const prefs = new Map<string, unknown>();
    let online = true;
    const collOf = (key: string): string => key.slice(0, key.lastIndexOf('/'));
    const wakeUp = (key: string): void => subs.get(collOf(key))?.forEach((cb) => cb());
    const visible = (d: ServerDoc): boolean => d.owner === null || d.owner === me;
    const pull = (key: string): void => {
      const d = docs.get(key);
      if (d && visible(d)) cache.set(key, { ...d });
      wakeUp(key);
    };
    phones.push({ deliver: (key) => online && pull(key) });

    const zone = (id: MemberId | undefined): number => members.find((m) => m.id === (id ?? me))?.zoneHours ?? 0;
    const platform: Platform = {
      who: (): Who => ({
        raftId: opts.raftId ?? 'raft-1', createdAt, me,
        members: members.map(({ id, name, joinedAt }) => ({ id, name, joinedAt })),
      }),
      now: () => clock.now,
      online: () => online,
      syncing: () => false,
      load: async () => {
        await Promise.resolve();
      },
      loaded: () => true,
      get: <T>(coll: string, id: string) => {
        const d = cache.get(`${coll}/${id}`);
        return d && { id, rev: d.rev, data: d.data as T };
      },
      list: <T>(coll: string) =>
        [...cache]
          .filter(([key]) => collOf(key) === coll)
          .map(([key, d]): StoredDoc<T> => ({ id: key.slice(coll.length + 1), rev: d.rev, data: d.data as T }))
          .sort((a, b) => (a.id < b.id ? -1 : 1)),
      put: async (coll, id, data, rev): Promise<CreateResult> => {
        const key = `${coll}/${id}`;
        await Promise.resolve();
        if (!online) return 'offline';
        if ((docs.get(key)?.rev ?? 0) !== rev) {
          pull(key);
          return 'conflict';
        }
        commit(key, plain(data), null);
        return 'ok';
      },
      update: async <T extends object>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined) => {
        const key = `${coll}/${id}`;
        for (;;) {
          await Promise.resolve();
          if (!online) return 'offline';
          const rev = docs.get(key)?.rev ?? 0;
          const next = fn(docs.get(key)?.data as T | undefined);
          if (next === undefined) return 'unchanged';
          await Promise.resolve();
          if ((docs.get(key)?.rev ?? 0) !== rev) continue;
          commit(key, plain(next), null);
          return 'ok';
        }
      },
      merge: async (coll, id, patch, o) => {
        const key = `${coll}/${id}`;
        const owner = o?.private ? me : null;
        if (online) commit(key, mergePatch(docs.get(key)?.data, plain(patch)), owner);
        else {
          queue.push({ key, patch: plain(patch), owner });
          const cur = cache.get(key);
          cache.set(key, { rev: cur?.rev ?? 0, owner, data: mergePatch(cur?.data, plain(patch)) });
          wakeUp(key);
        }
      },
      subscribe: (coll, cb) => {
        const set = subs.get(coll) ?? new Set();
        subs.set(coll, set.add(cb));
        return () => set.delete(cb);
      },
      onChange: (cb) => {
        watchers.add(cb);
        return () => watchers.delete(cb);
      },
      getPref: <T>(key: string, fallback: T) => (prefs.has(key) ? (prefs.get(key) as T) : fallback),
      setPref: (key, value) => void prefs.set(key, value),
    };

    const AMOUNTS: Record<string, [shells: number, pearls: number]> = {
      'milestone.welcome-back': [15, 0], 'milestone.first-season': [0, 5],
    };
    const services: Services = {
      localDay: (id, atMs) => new Date(atMs + (zone(id) - 4) * 3_600_000).toISOString().slice(0, 10),
      feedRange: async (from, to) => raft.feed.filter((i) => i.at >= from && i.at <= to),
      marks: async (from, to) => {
        const out: { day: DayKey; mark: DayMark }[] = [];
        for (let day = from; day <= to; day = addDays(day, 1)) out.push({ day, mark: raft.marks.get(day) ?? 'none' });
        return out;
      },
      bumpStat: (name) => void raft.stats.set(name, (raft.stats.get(name) ?? 0) + 1),
      grant: async ({ key, sourceId, quiet }) => {
        const id = `${key}|${sourceId}`;
        const old = raft.grants.get(id);
        if (old) return { ...old, duplicate: true };
        const [shells, pearls] = AMOUNTS[key] ?? [0, 0];
        const receipt = { grantId: id, shells, pearls, bondXp: 0, duplicate: false, resting: false, quiet, by: me, key };
        raft.grants.set(id, receipt);
        return receipt;
      },
      preview: (key) => ({ shells: AMOUNTS[key]?.[0] ?? 0, pearls: AMOUNTS[key]?.[1] ?? 0, bondXp: 0 }),
      saveCard: async (card) => {
        const id = `${card.kind}.${card.id ?? card.day}`;
        raft.cards.set(id, card); // like the Logbook: one page per kind and id, the latest version stays
        return id;
      },
      untuckCard: async (id) => void raft.tucked.delete(id),
      post: async (post) => void raft.posts.set(`${post.kind}|${post.sourceId}`, { kind: post.kind, line: post.line }),
      notice: async (n) => {
        for (const m of members) {
          const id = `${m.id}|${n.tag}`;
          if (!raft.notices.has(id)) raft.notices.set(id, { kind: n.kind, title: n.title, to: m.id, resolved: false });
        }
      },
      resolveNotice: async (tag) => {
        const n = raft.notices.get(`${me}|${tag}`);
        if (n) n.resolved = true;
      },
      toast: (title) => void raft.toasts.push({ to: me, title }),
    };

    return {
      platform,
      services,
      setOnline(next: boolean): void {
        online = next;
        if (next) {
          for (const w of queue.splice(0)) commit(w.key, mergePatch(docs.get(w.key)?.data, w.patch), w.owner);
          [...docs.keys()].forEach(pull);
        }
        watchers.forEach((cb) => cb());
      },
    };
  }

  return raft;
}
export type FakeRaft = ReturnType<typeof createFakeRaft>;

/** Noon UTC of a day label. */
export const noon = (day: DayKey): number => utcMidnight(day) + 12 * 3_600_000;
