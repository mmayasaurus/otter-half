// The live platform behind port.ts. The only file of the kit that names the SDK, the facades and the services.
import { useMemo } from 'react';
import { useSearch } from 'wouter';
import { useAlmanac } from '@/core/almanac';
import { dateLabel, useNames } from '@/core/copy';
import {
  addDays, diffDays, localDay, PawHoldPad, stampDay, TideChart, TogetherDays, useAshore, useLocalDay, usePace, usePawHold, useTuckedIn,
} from '@/core/days';
import { feed, useFeed, WakeFeed } from '@/core/feed';
import { bumpStat } from '@/core/keepsakes';
import { go } from '@/core/nav';
import { notify, useInbox, useQuietTide, WaitingTray } from '@/core/notify';
import { findShellRoute, getFeature, ShellBlocks, useFeatures, useShellBlocks } from '@/core/registry';
import type { ShellSlot } from '@/core/registry';
import { BondRing, rewards, useBond, useWallet, WalletChip } from '@/core/rewards';
import { channel, db, newId, now, session, useCollection, useConnection, usePresence, useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMutualOptIn } from '@/core/services';
import { coveArt } from './art/coveArt';
import { TOUCH_CHANNEL } from './config';
import { installPort } from './port';
import type { HomePort, Person, PortDoc } from './port';
import type { TouchMsg } from './types';
import { configureHome } from './wiring';

const KIT = 'meta-home';
/** Read by the Logbook and the first-week journey: the names are fixed. */
const STAT = { sent: `${KIT}.touchSent`, answered: `${KIT}.touchAnswered`, live: `${KIT}.touchLive` } as const;

const person = (m: Member | null | undefined): Person | null => m ?? null;
const channelOf = () => channel<TouchMsg>(TOUCH_CHANNEL);
/** Locked documents carry no data; nothing here is ever locked, but the type says it may be. */
const readable = <T,>(docs: readonly { id: string; data: T; locked?: boolean }[]): PortDoc<T>[] =>
  docs.filter((d) => !d.locked).map((d) => ({ id: d.id, data: d.data }));

// The SDK offers live connection and presence as hooks only. TouchHost is mounted app-wide and calls both hooks'
// wrappers below, so the engine can read the latest values between renders.
let online = typeof navigator === 'undefined' ? true : navigator.onLine;
let partnerOnline = false;
let quietUntil: number | null = null;

const live: HomePort = {
  useMe: () => person(useSession().me),
  usePartner: () => person(useSession().partner),
  useRaftName: () => useNames().raft,
  me: () => person(session.get().me),
  partner: () => person(session.get().partner),

  now,
  newId,
  useDay: useLocalDay,
  day: () => localDay(),
  dayDiff: diffDays,
  addDays,
  softDate: (day) => dateLabel(day, 'soft'),

  db: {
    get: <T,>(coll: string, id: string) => {
      const doc = db.get<T>(coll, id);
      return doc && !doc.locked ? doc.data : undefined;
    },
    list: <T,>(coll: string) => readable(db.list<T>(coll)),
    load: (coll) => db.load(coll),
    merge: (coll, id, patch, opts) => db.merge(coll, id, patch, opts),
    inc: (coll, id, field, by) => db.inc(coll, id, field, by),
    del: (coll, id) => db.del(coll, id),
    useDocs: <T,>(coll: string) => {
      const { docs, loading } = useCollection<T>(coll);
      return useMemo(() => ({ docs: readable(docs), loading }), [docs, loading]);
    },
  },
  useConnection() {
    const c = useConnection();
    online = c.online;
    return { online: c.online, pending: c.pendingWrites };
  },
  online: () => online,

  usePresence() {
    const p = usePresence();
    partnerOnline = p.online;
    return { online: p.online, route: p.at };
  },
  partnerOnline: () => partnerOnline,
  channel: {
    send: (msg) => channelOf().send(msg),
    on: (cb) => channelOf().on(cb),
  },

  useTuckedIn,
  usePace,
  useAshore,
  usePawHold,
  stampRitual: () => stampDay('ritual', KIT),

  useWallet,
  useBond,
  grant: (key, sourceId, quiet) => rewards.grant({ key, moduleId: KIT, sourceId, quiet }),

  useInbox() {
    const { items, waiting, unread, markRead } = useInbox();
    return useMemo(
      () => ({
        items: items.map((n) => ({ id: n.id, tag: n.tag, moduleId: n.moduleId, unread: n.readAt === undefined })),
        waiting: waiting.length,
        unread,
        markRead,
      }),
      [items, waiting, unread, markRead],
    );
  },
  useQuietTide() {
    const { until, set } = useQuietTide();
    quietUntil = until;
    return useMemo(() => ({ until, set: async (hours: 1 | 4 | 24 | null) => set(hours) }), [until, set]);
  },
  quietUntil: () => quietUntil,
  async sendTouchNotice(n) {
    await notify.send({ to: 'partner', cls: 'partner', moduleId: KIT, ...n });
  },
  toast: (t) => notify.toast(t),
  useHasFeed: (days) => useFeed({ days, limit: 1 }).length > 0,
  async postExchange(line, day) {
    await feed.post({ kind: 'touch.exchange', moduleId: KIT, line, actors: 'raft', weight: 1, dedupeKey: `touch-exchange:${day}` });
  },
  bump: (name) => bumpStat(STAT[name]),

  useFeatures() {
    const { features, loading } = useFeatures();
    const spicy = useMutualOptIn('tier.spicy').active;
    return useMemo(() => ({ features: spicy ? features : features.filter((f) => f.contentTier !== 'spicy'), loading }), [features, loading, spicy]);
  },
  hasFeature: (id) => getFeature(id) !== undefined,

  go: (path, opts) => go(path, opts),
  hasScreen: (path) => findShellRoute(path) !== null,
  useSearch,

  ui: {
    BondRing,
    WalletChip,
    WaitingTray,
    WakeFeed,
    TideChart,
    TogetherDays,
    PawHoldPad,
    Blocks: ({ slot }) => ShellBlocks({ slot: slot as ShellSlot }),
    useBlockKits(slot) {
      const blocks = useShellBlocks(slot as ShellSlot);
      return useMemo(() => blocks.map((b) => b.kit), [blocks]);
    },
  },
};

installPort(live);
configureHome({ otterArt: coveArt, useSeason: () => useAlmanac().season });
