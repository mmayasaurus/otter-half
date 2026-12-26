// One pretend phone: a complete Env over a FakeServer. Two of them on one server are a couple.
import { useCallback, useRef, useSyncExternalStore } from 'react';
import { OfflineError } from '@/core/sdk';
import { TIDE_SHAPE } from '../codes';
import { COLL, JOURNEY_ID, PREFS, type JourneyDoc } from '../docs';
import { no, ok, type DocPort, type Env, type PushView, type RaftInfo, type StoredDoc } from '../ports';
import type { DayKey, MemberId, Platform, RaftId, RewardReceipt } from '../types';
import { PAIR_PAYS, PAYS, STARTER_SHELLS, XP_PER_LEVEL } from './config';
import { FakeParts } from './parts';
import { HOUR, mergePatch, type FakeServer, type RaftRow } from './server';

export interface PhoneOptions {
  tzHours?: number;
  platform?: Platform;
  standalone?: boolean;
  removal?: 'member' | 'restart';
  /** false: like a server that cannot say who is behind a code. */
  canPeek?: boolean;
  share?: 'shared' | 'dismissed' | 'unavailable';
  features?: string[];
  push?: PushView;
  keyAvailable?: boolean;
  path?: string;
  canPrompt?: boolean;
  /** false: the browser refuses to copy. */
  canCopy?: boolean;
  installedNow?: boolean;
}
export interface Phone {
  env: Env;
  server: FakeServer;
  options: PhoneOptions;
  /** Changes options (or anything else) and redraws. */
  set(patch: Partial<PhoneOptions> & { offline?: boolean; touches?: number; ashore?: boolean }): void;
  offline(): boolean;
  raft(): RaftRow | null;
  me(): MemberId | null;
  prefs: Map<string, unknown>;
  shared: { title: string; text: string; url: string }[];
  clipboard: { text: string | null };
  location(): { path: string; search: string };
  signIn(raft: RaftId, member: MemberId): void;
  /** The next join answer gets lost on its way back. */
  loseNextJoinAnswer(): void;
}

type Op = (docs: Map<string, StoredDoc<object>>) => void;
const DAY = 24 * HOUR;
const dayKey = (ms: number): DayKey => new Date(ms).toISOString().slice(0, 10);

export function makePhone(server: FakeServer, options: PhoneOptions = {}): Phone {
  let session: { raft: RaftId; member: MemberId } | null = null;
  let removed = false;
  let offline = false;
  let touches = 0;
  let ashore = false;
  let version = 0;
  let loseJoin = false;
  let location = { path: options.path ?? '/', search: '' };
  const history: { path: string; search: string }[] = [];
  const prefs = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  const shared: Phone['shared'] = [];
  const clipboard: Phone['clipboard'] = { text: null };
  // Offline: a frozen copy of what this phone had, plus what it wrote since.
  let frozen: Map<string, StoredDoc<object>[]> | null = null;
  let queue: { coll: string; op: Op; send: () => void }[] = [];

  const bump = () => {
    version += 1;
    listeners.forEach((fn) => fn());
  };
  server.subscribe(() => {
    if (!offline && session && !server.rafts.get(session.raft)?.members.some((m) => m.id === session?.member)) {
      removed = prefs.has(PREFS.unconfirmed);
      session = null;
    }
    bump();
  });
  const row = (): RaftRow | null => (session ? (server.rafts.get(session.raft) ?? null) : null);

  const cache = new Map<string, { version: number; docs: StoredDoc<object>[] }>();
  const view = (coll: string): StoredDoc<object>[] => {
    const hit = cache.get(coll);
    if (hit?.version === version) return hit.docs;
    let docs = !session ? [] : frozen ? (frozen.get(coll) ?? []) : server.list(session.raft, coll, session.member);
    const mine = queue.filter((q) => q.coll === coll);
    if (mine.length) {
      const map = new Map(docs.map((d) => [d.id, d]));
      mine.forEach((q) => q.op(map));
      docs = [...map.values()];
    }
    cache.set(coll, { version, docs });
    return docs;
  };
  /** Runs now, or is kept for later and shown right away. */
  const write = (coll: string, op: Op, send: () => void): Promise<void> => {
    if (!session) return Promise.reject(new Error('signed out'));
    if (offline) queue.push({ coll, op, send });
    else send();
    bump();
    return Promise.resolve();
  };

  const useVersion = (): number => useSyncExternalStore(
    useCallback((fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); }, []),
    () => version, () => version,
  );

  const raftInfo = (): RaftInfo | null => {
    const raft = row();
    if (!raft || !session) return null;
    const journey = view(COLL.journey).find((d) => d.id === JOURNEY_ID)?.data as JourneyDoc | undefined;
    return {
      id: raft.id, name: raft.name, createdAt: raft.createdAt, members: raft.members, me: session.member,
      firstAboard: raft.members[0].id, launched: journey?.launched === true,
      ...(raft.confirmed ? { confirmedMemberId: raft.confirmed } : null),
    };
  };
  let raftCache: { version: number; raft: RaftInfo | null } = { version: -1, raft: null };
  const raft = (): RaftInfo | null => {
    if (raftCache.version !== version) raftCache = { version, raft: raftInfo() };
    return raftCache.raft;
  };

  const docs: DocPort = {
    use<T>(coll: string) {
      useVersion();
      const list = view(coll) as StoredDoc<T>[];
      const last = useRef<{ list: StoredDoc<T>[]; out: { docs: StoredDoc<T>[]; loading: boolean } } | null>(null);
      if (last.current?.list !== list) last.current = { list, out: { docs: list, loading: false } };
      return last.current.out;
    },
    load: async () => {},
    get: <T,>(coll: string, id: string) => view(coll).find((d) => d.id === id) as StoredDoc<T> | undefined,
    set: (coll, id, data, opts) => {
      const s = session;
      return write(coll, (map) => map.set(id, { id, data: structuredClone(data), private: opts?.private ?? false, createdBy: s?.member ?? '' }),
        () => s && server.put(s.raft, coll, id, data, s.member, opts));
    },
    merge: (coll, id, patch, opts) => {
      const s = session;
      return write(coll,
        (map) => {
          const old = map.get(id);
          map.set(id, { id, private: old?.private ?? opts?.private ?? false, createdBy: old?.createdBy ?? s?.member ?? '', data: mergePatch(old?.data, patch) as object });
        },
        () => s && server.put(s.raft, coll, id, mergePatch(server.row(s.raft, coll, id)?.data, patch) as object, s.member, opts));
    },
    del: (coll, id) => {
      const s = session;
      return write(coll, (map) => map.delete(id), () => s && server.drop(s.raft, coll, id));
    },
    update: async (coll, id, fn) => {
      if (offline) throw new OfflineError();
      if (session) server.cas(session.raft, coll, id, session.member, fn as (cur: object | undefined) => object | undefined);
    },
    makePrivate: async <T extends object>(coll: string, id: string, as: { id: string; data: T }, allowed: (cur: T) => boolean) => {
      if (offline) throw new OfflineError();
      if (!session) return false;
      const { raft: at, member } = session;
      let may = false;
      server.cas(at, coll, id, member, (cur) => { may = cur !== undefined && allowed(cur as T); return may ? cur : undefined; });
      if (!may) return false;
      server.drop(at, coll, id);
      server.put(at, coll, as.id, as.data, member, { private: true });
      return true;
    },
  };

  const receipt = (key: string, pay: { shells: number; pearls: number; bondXp: number } | null): RewardReceipt => {
    const xp = (row()?.grants ?? []).reduce((n, g) => n + g.bondXp, 0);
    const level = (n: number) => 1 + Math.floor(n / XP_PER_LEVEL);
    const from = level(xp - (pay?.bondXp ?? 0));
    const to = level(xp);
    return { grantId: key, shells: pay?.shells ?? 0, pearls: pay?.pearls ?? 0, bondXp: pay?.bondXp ?? 0, duplicate: !pay, resting: false, ...(to > from ? { levelUp: { from, to } } : null) };
  };
  const pay = (key: string, sourceId: string, amount: { shells: number; pearls: number; bondXp: number }, scope: 'member' | 'raft'): RewardReceipt => {
    const r = row();
    if (!r || !session) return receipt(key, null);
    if (r.grants.some((g) => g.key === key && g.sourceId === sourceId && (scope === 'raft' || g.memberId === session?.member))) return receipt(key, null);
    r.grants.push({ key, sourceId, memberId: session.member, ...amount });
    server.touch();
    return receipt(key, amount);
  };

  const local = (ms: number) => ms + (options.tzHours ?? 0) * HOUR - 4 * HOUR;
  const today = (): DayKey => dayKey(local(server.now));

  const env: Env = {
    identity: {
      useRaft: () => { useVersion(); return raft(); },
      raft,
      useRemoved: () => { useVersion(); return removed; },
      clearRemoved: () => { removed = false; prefs.delete(PREFS.unconfirmed); bump(); },
      createRaft: async ({ raftName, me }) => {
        if (offline) return no('offline');
        const made = server.createRaft(raftName, me);
        session = made;
        bump();
        return ok(undefined);
      },
      currentCode: async () => ok(row()?.code ?? null),
      useCode: () => { useVersion(); return row()?.code ?? null; },
      mintCode: async () => {
        if (offline) return no('offline');
        if (!session) return no('full');
        return server.mint(session.raft);
      },
      peekCode: async (code) => {
        if (offline) return no('offline');
        if (options.canPeek === false) return ok(null);
        return server.peek(code);
      },
      joinByCode: async ({ code, me, attemptId }) => {
        if (offline) return no('offline');
        const res = server.join(code, me, attemptId);
        if (!res.ok) return res;
        if (loseJoin) {
          loseJoin = false;
          return no('offline');
        }
        session = res.value;
        prefs.set(PREFS.unconfirmed, res.value.raft);
        bump();
        return ok(undefined);
      },
      retryAt: () => server.retryAt(),
      confirmPartner: async (id) => {
        if (offline) return no('offline');
        return session ? server.confirm(session.raft, id) : no('gone');
      },
      removal: options.removal ?? 'member',
      removeUnconfirmedMember: async (id) => {
        if (offline) return no('offline');
        if (!session) return no('gone');
        if ((options.removal ?? 'member') === 'member') return server.remove(session.raft, id);
        const old = server.must(session.raft);
        if (old.confirmed === id) return no('already-confirmed');
        const { name, members } = old;
        const { id: _id, ...me } = members.find((m) => m.id === session?.member) ?? members[0];
        const gone = session.raft;
        session = null;
        server.dissolve(gone);
        session = server.createRaft(name, me);
        bump();
        return ok(undefined);
      },
      linkPhone: async () => (offline ? no('offline') : ok({ code: 'WAVE2TJQ', expiresAt: server.now + 10 * 60_000 })),
      leaveSoloRaft: async () => {
        if (offline) return no('offline');
        const r = row();
        if (!r || r.members.length > 1) return no('not-solo');
        session = null;
        server.dissolve(r.id);
        return ok(undefined);
      },
      updateMe: async (patch) => {
        const member = row()?.members.find((m) => m.id === session?.member);
        if (member) Object.assign(member, patch);
        server.touch();
        return ok(undefined);
      },
      codeShape: TIDE_SHAPE,
    },
    docs,
    money: {
      grant: async (key, sourceId) => pay(key, sourceId, PAYS[key], PAYS[key].scope),
      pairHalf: async (key, pairId) => {
        const r = row();
        if (!r || !session) return receipt(key, null);
        const who = r.halves.get(`${key}|${pairId}`) ?? new Set<MemberId>();
        r.halves.set(`${key}|${pairId}`, who.add(session.member));
        return who.size === 2 ? pay(key, pairId, { shells: 0, ...PAIR_PAYS }, 'raft') : receipt(key, null);
      },
      starterShells: () => STARTER_SHELLS,
    },
    news: {
      send: async (n) => {
        const r = row();
        const to = r?.members.find((m) => m.id !== session?.member);
        if (!r || !to || !session) return;
        const old = r.notices.find((x) => x.tag === n.tag && x.to === to.id);
        const next = { to: to.id, from: session.member, tag: n.tag, kind: n.kind, title: n.title, body: n.body, link: n.link, sealed: n.sealed, count: (old?.count ?? 0) + 1 };
        if (old) Object.assign(old, next);
        else r.notices.push(next);
        server.touch();
      },
      resolve: async (tag) => {
        const r = row();
        if (r) r.notices = r.notices.filter((n) => !(n.tag === tag && n.to === session?.member));
        server.touch();
      },
      post: async (p) => {
        const r = row();
        if (r && session && !r.feed.some((f) => f.sourceId === p.sourceId)) r.feed.push({ kind: p.kind, line: p.line, by: session.member, sourceId: p.sourceId, weight: p.weight });
        server.touch();
      },
      bump: (stat, by = 1) => {
        const r = row();
        if (r) r.stats[stat] = (r.stats[stat] ?? 0) + by;
      },
    },
    days: {
      useToday: () => { useVersion(); return today(); },
      today,
      dayOf: (ms) => dayKey(local(ms)),
      diff: (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY),
      add: (day, n) => dayKey(Date.parse(day) + n * DAY),
      stampRitual: async () => {
        const r = row();
        if (r) r.stats['ritual-days'] = (r.stats['ritual-days'] ?? 0) + 1;
      },
    },
    hooks: {
      usePaw: () => {
        useVersion();
        const paw = row()?.paw;
        const mine = Boolean(session && paw?.mine.has(session.member));
        const size = paw?.mine.size ?? 0;
        return { mine, theirs: size > (mine ? 1 : 0), complete: size > 1, everMine: Boolean(session && paw?.ever.has(session.member)) };
      },
      useBondLevel: () => { useVersion(); return 1 + Math.floor((row()?.grants ?? []).reduce((n, g) => n + g.bondXp, 0) / XP_PER_LEVEL); },
      useAshore: () => { useVersion(); return ashore; },
      usePearlShelf: () => ({ open: false, level: 2, opensOn: (row()?.createdAt ?? server.now) + 7 * DAY }),
      useFeatureIds: () => { useVersion(); return featureSet(options.features); },
      useRaftKey: () => {
        useVersion();
        const keys = row()?.keys;
        const mine = Boolean(session && keys?.has(session.member));
        const words = (prefs.get('demo.key-words') as string[] | undefined) ?? null;
        return {
          available: options.keyAvailable ?? true, mine, theirs: (keys?.size ?? 0) > (mine ? 1 : 0), words,
          make: async () => {
            if (offline || !session) return null;
            const next = ['kettle', 'harbour', 'pebble', 'lantern', 'biscuit', 'willow'];
            prefs.set('demo.key-words', next);
            row()?.keys.add(session.member);
            server.touch();
            return next;
          },
        };
      },
      useOnline: () => { useVersion(); return !offline; },
      usePush: () => { useVersion(); return options.push === undefined ? null : options.push; },
      useTouchesSent: () => { useVersion(); return touches; },
    },
    parts: FakeParts,
    device: {
      origin: () => 'https://otterhalf.example',
      platform: () => options.platform ?? 'ios-safari',
      standalone: () => options.standalone ?? true,
      installSkipped: () => prefs.get(PREFS.installSkipped) === true,
      setInstallSkipped: (value) => { prefs.set(PREFS.installSkipped, value); bump(); },
      useInstall: () => {
        useVersion();
        return {
          canPrompt: options.canPrompt ?? false,
          installedNow: options.installedNow ?? false,
          prompt: async () => { options.installedNow = true; bump(); return 'accepted'; },
        };
      },
      share: async (d) => {
        const how = options.share ?? 'shared';
        if (how === 'shared') shared.push(d);
        return how;
      },
      copy: async (text) => {
        if (options.canCopy === false) return false;
        clipboard.text = text;
        return true;
      },
      paste: async () => clipboard.text,
      persistStorage: () => {},
      now: () => server.now,
      newId: () => server.id('id'),
    },
    prefs: {
      get: <T,>(key: string, fallback: T) => (prefs.has(key) ? (prefs.get(key) as T) : fallback),
      set: (key, value) => { if (value === null || value === undefined) prefs.delete(key); else prefs.set(key, value); bump(); },
      subscribe: (_key, fn) => { listeners.add(fn); return () => void listeners.delete(fn); },
    },
    nav: {
      useLocation: () => { useVersion(); return location; },
      go: (to, opts) => {
        const [path, search = ''] = to.split('?');
        if (!opts?.replace) history.push(location);
        location = { path, search: search ? `?${search}` : '' };
        bump();
      },
      back: () => { location = history.pop() ?? { path: '/', search: '' }; bump(); },
    },
  };

  const phone: Phone = {
    env, server, options, prefs, shared, clipboard,
    set: (patch) => {
      const { offline: off, touches: n, ashore: away, ...rest } = patch;
      Object.assign(options, rest);
      if (rest.removal) env.identity.removal = rest.removal;
      if (n !== undefined) touches = n;
      if (away !== undefined) ashore = away;
      if (off === true && !offline) {
        frozen = new Map(Object.values(COLL).map((c) => [c, structuredClone(view(c))]));
        offline = true;
      } else if (off === false && offline) {
        offline = false;
        frozen = null;
        const send = queue;
        queue = [];
        send.forEach((q) => q.send());
      }
      bump();
    },
    offline: () => offline,
    raft: row,
    me: () => session?.member ?? null,
    location: () => location,
    signIn: (raftId, member) => { session = { raft: raftId, member }; bump(); },
    loseNextJoinAnswer: () => { loseJoin = true; },
  };
  return phone;
}

const NO_FEATURES: ReadonlySet<string> = new Set();
const sets = new Map<string, ReadonlySet<string>>();
function featureSet(ids?: string[]): ReadonlySet<string> {
  if (!ids?.length) return NO_FEATURES;
  const key = ids.join();
  if (!sets.has(key)) sets.set(key, new Set(ids));
  return sets.get(key) as ReadonlySet<string>;
}
