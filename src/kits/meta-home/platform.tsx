// The live platform behind port.ts. The only file of the kit that names the SDK, the facades and the services.
import { memo, useEffect, useMemo, useState } from 'react';
import { useSearch } from 'wouter';
import { useAlmanac } from '@/core/almanac';
import { presenceDetail, shareLevelsReady, useMutualSwitch, useShareLevel } from '@/core/consent';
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
import { usePref } from '@/core/prefs';
import { BondRing, rewards, useBond, useWallet, WalletChip } from '@/core/rewards';
import { channel, db, newId, now, session, useCollection, useConnection, usePresence, useSession } from '@/core/sdk';
import type { Json, Member } from '@/core/sdk';
import { coveArt } from './art/coveArt';
import { TOUCH_CHANNEL } from './config';
import { seenPresence } from './logic';
import { installPort } from './port';
import type { HomePort, Person, PortDoc } from './port';
import type { TouchMsg } from './types';
import { configureHome } from './wiring';

const KIT = 'meta-home';
/** Read by the Logbook and the first-week journey: the names are fixed. */
const STAT = { sent: `${KIT}.touchSent`, answered: `${KIT}.touchAnswered`, live: `${KIT}.touchLive` } as const;

/** The shell's own "Jump back in" list on this phone, newest first; only read here. */
const SHELL_RECENTS = 'shell.recents';
const NEVER_OPENED: readonly { id: string }[] = [];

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
    count: (coll, id, field, patch) =>
      db.batch([
        { op: 'inc', coll, id, field, by: 1 },
        { op: 'merge', coll, id, patch: patch as Json },
      ]),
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
    const p = seenPresence(usePresence());
    partnerOnline = p.online;
    return p;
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
    const spicy = useMutualSwitch('tier.spicy').active;
    return useMemo(() => ({ features: spicy ? features : features.filter((f) => f.contentTier !== 'spicy'), loading }), [features, loading, spicy]);
  },
  hasFeature: (id) => getFeature(id) !== undefined,
  useRecentFeatures() {
    const [opened] = usePref<readonly { id: string }[]>(SHELL_RECENTS, NEVER_OPENED);
    return useMemo(() => (Array.isArray(opened) ? opened.map((r) => r.id) : []), [opened]);
  },

  go: (path, opts) => go(path, opts),
  hasScreen: (path) => findShellRoute(path) !== null,
  useSearch,

  ui: {
    // memo: a change on the Float must not draw other kits' pieces again; they follow their own data
    BondRing: memo(BondRing),
    WalletChip: memo(WalletChip),
    WaitingTray: memo(WaitingTray),
    WakeFeed: memo(WakeFeed),
    TideChart: memo(TideChart),
    TogetherDays: memo(TogetherDays),
    PawHoldPad: memo(PawHoldPad),
    Blocks: memo(function Blocks({ slot }: { slot: string }) {
      return <ShellBlocks slot={slot as ShellSlot} />;
    }),
    useBlockKits(slot) {
      const blocks = useShellBlocks(slot as ShellSlot);
      return useMemo(() => blocks.map((b) => b.kit), [blocks]);
    },
  },
};

/** My "Being here" level from the Locker; null until this phone knows it (it reads as private before that). */
function usePresenceShared(): boolean | null {
  const me = useSession().me?.id ?? null;
  const [known, setKnown] = useState<string | null>(null);
  useShareLevel('presence'); // draws again when the level changes
  useEffect(() => {
    if (!me) return undefined;
    let alive = true;
    void shareLevelsReady().then(() => {
      if (alive) setKnown(me);
    });
    return () => {
      alive = false;
    };
  }, [me]);
  return me !== null && known === me ? presenceDetail() !== 'napping' : null;
}

installPort(live);
configureHome({ otterArt: coveArt, useSeason: () => useAlmanac().season, usePresenceShared });
