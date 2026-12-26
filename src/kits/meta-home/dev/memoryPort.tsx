// An in-memory platform for the demo page and the component tests: two people, one phone, no server.
import type { ComponentType } from 'react';
import type { Feature } from '@/core/registry';
import { createStore } from '../store';
import type { HomePieces, HomePort, Person, PortDoc, TouchNotice } from '../port';
import type { DayKey, Pace, TouchMsg } from '../types';

export interface World {
  me: Person;
  partner: Person | null;
  raft: string;
  nowShift: number;
  day: DayKey;
  online: boolean;
  pending: number;
  partnerOnline: boolean;
  partnerRoute: string | null;
  tucked: boolean;
  pace: Pace;
  ashore: Record<string, { ashore: boolean; until?: DayKey }>;
  paw: { complete: boolean; live: boolean };
  resting: boolean;
  bondIntroduced: boolean;
  waiting: number;
  unread: number;
  quietUntil: number | null;
  hasFeed: boolean;
  features: readonly Feature[];
  /** Features opened on this phone, newest first. */
  recent?: readonly string[];
  search: string;
  notices: { id: string; tag: string; moduleId: string; unread: boolean }[];
}

export interface MemoryPort {
  port: HomePort;
  world: ReturnType<typeof createStore<World>>;
  /** Everything the Float asked for, newest last. */
  log: string[];
  sent: { notices: TouchNotice[]; msgs: TouchMsg[]; toasts: string[]; paths: string[] };
  /** A message from the partner's phone. */
  receive(msg: TouchMsg): void;
  put(coll: string, id: string, data: Record<string, unknown>): void;
  read<T>(coll: string, id: string): T | undefined;
}

type Rec = Record<string, unknown>;
const isObject = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
function mergePatch(base: unknown, patch: Rec): Rec {
  const out: Rec = isObject(base) ? { ...base } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = isObject(v) ? mergePatch(out[k], v) : v;
  }
  return out;
}

const dayMs = (d: DayKey): number => Date.parse(`${d}T00:00:00Z`);

const NONE_OPENED: readonly string[] = [];

export function createMemoryPort(initial: World, ui: Partial<HomePieces> = {}): MemoryPort {
  const world = createStore<World>(initial);
  const colls = new Map<string, ReturnType<typeof createStore<readonly PortDoc<unknown>[]>>>();
  const coll = (name: string) => {
    let c = colls.get(name);
    if (!c) colls.set(name, (c = createStore<readonly PortDoc<unknown>[]>([])));
    return c;
  };
  const write = (name: string, id: string, next: (prev: unknown) => unknown): void => {
    coll(name).set((docs) => {
      const at = docs.find((d) => d.id === id);
      const doc = { id, data: next(at?.data) };
      return at ? docs.map((d) => (d.id === id ? doc : d)) : [...docs, doc];
    });
  };
  const listeners = new Set<(msg: TouchMsg, from: string) => void>();
  const log: string[] = [];
  const sent: MemoryPort['sent'] = { notices: [], msgs: [], toasts: [], paths: [] };
  let ids = 0;
  const Nothing: ComponentType = () => null;
  const now = (): number => Date.now() + world.get().nowShift;
  const set = (patch: Partial<World>): void => world.set((w) => ({ ...w, ...patch }));

  const port: HomePort = {
    useMe: () => world.use().me,
    usePartner: () => world.use().partner,
    useRaftName: () => world.use().raft,
    me: () => world.get().me,
    partner: () => world.get().partner,
    now,
    newId: () => `${String(now()).padStart(15, '0')}-${String((ids += 1)).padStart(4, '0')}`,
    useDay: () => world.use().day,
    day: () => world.get().day,
    dayDiff: (a, b) => Math.round((dayMs(a) - dayMs(b)) / 86_400_000),
    addDays: (d, n) => new Date(dayMs(d) + n * 86_400_000).toISOString().slice(0, 10),
    softDate: (d) => new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' }).format(dayMs(d)),
    db: {
      get: <T,>(c: string, id: string) => coll(c).get().find((d) => d.id === id)?.data as T | undefined,
      list: <T,>(c: string) => coll(c).get() as PortDoc<T>[],
      load: () => Promise.resolve(),
      async merge(c, id, patch) {
        write(c, id, (prev) => mergePatch(prev, patch));
      },
      async count(c, id, field, patch) {
        write(c, id, (prev) => mergePatch({ ...(prev as Rec), [field]: Number((prev as Rec | undefined)?.[field] ?? 0) + 1 }, patch));
      },
      async del(c, id) {
        coll(c).set((docs) => docs.filter((d) => d.id !== id));
      },
      useDocs: <T,>(c: string) => ({ docs: coll(c).use() as readonly PortDoc<T>[], loading: false }),
    },
    useConnection: () => {
      const { online, pending } = world.use();
      return { online, pending };
    },
    online: () => world.get().online,
    usePresence: () => {
      const w = world.use();
      return { online: w.partnerOnline, route: w.partnerRoute };
    },
    partnerOnline: () => world.get().partnerOnline,
    channel: {
      send: (msg) => void sent.msgs.push(msg),
      on(cb) {
        listeners.add(cb);
        return () => void listeners.delete(cb);
      },
    },
    useTuckedIn: () => ({
      tuckedIn: world.use().tucked,
      async tuckIn(why) {
        log.push(`tuck:${why}`);
        set({ tucked: true });
      },
    }),
    usePace: () => [world.use().pace, (pace) => set({ pace })],
    useAshore(id) {
      const w = world.use();
      const who = id ?? w.me.id;
      return {
        ...(w.ashore[who] ?? { ashore: false }),
        async set(days) {
          set({ ashore: { ...world.get().ashore, [who]: days === null ? { ashore: false } : { ashore: true, until: port.addDays(world.get().day, days - 1) } } });
        },
      };
    },
    usePawHold: () => world.use().paw,
    async stampRitual() {
      log.push('stamp');
    },
    useWallet: () => ({ resting: world.use().resting }),
    useBond: () => ({ introduced: world.use().bondIntroduced }),
    async grant(key, sourceId) {
      const line = `grant:${key}:${sourceId}`;
      const first = !log.includes(line);
      log.push(line);
      return { shells: first && key === 'first.try' ? 5 : 0 };
    },
    useInbox: () => {
      const w = world.use();
      return {
        items: w.notices,
        waiting: w.waiting,
        unread: w.unread,
        markRead(id) {
          log.push(`read:${id}`);
          set({ notices: world.get().notices.map((n) => (n.id === id ? { ...n, unread: false } : n)) });
        },
      };
    },
    useQuietTide: () => ({
      until: world.use().quietUntil,
      async set(hours) {
        set({ quietUntil: hours === null ? null : now() + hours * 3_600_000 });
      },
    }),
    quietUntil: () => world.get().quietUntil,
    async sendTouchNotice(n) {
      sent.notices.push(n);
    },
    toast: ({ title }) => void sent.toasts.push(title),
    useHasFeed: () => world.use().hasFeed,
    async postExchange(line) {
      log.push(`feed:${line}`);
    },
    bump: (name) => void log.push(`stat:${name}`),
    useFeatures: () => ({ features: world.use().features, loading: false }),
    useRecentFeatures: () => world.use().recent ?? NONE_OPENED,
    hasFeature: (id) => world.get().features.some((f) => f.id === id),
    hasScreen: () => true,
    go(path, opts) {
      sent.paths.push(path);
      if (opts?.replace) set({ search: path.split('?')[1] ?? '' });
    },
    useSearch: () => world.use().search,
    ui: {
      BondRing: Nothing, WalletChip: Nothing, WaitingTray: Nothing, WakeFeed: Nothing, TideChart: Nothing, TogetherDays: Nothing,
      PawHoldPad: Nothing, Blocks: Nothing, useBlockKits: () => [], ...ui,
    },
  };
  return {
    port, world, log, sent,
    receive: (msg) => listeners.forEach((cb) => cb(msg, msg.from)),
    put: (c, id, data) => write(c, id, () => data),
    read: <T,>(c: string, id: string) => coll(c).get().find((d) => d.id === id)?.data as T | undefined,
  };
}
