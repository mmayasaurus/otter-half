// React views of the economy (spec 3.4).
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { now, useCollection, useDoc, useSession } from '@/core/sdk';
import { useWallet as usePlatformWallet } from '@/core/services';
import { CAPS, DAY_MS, LANTERN } from './config';
import { bondInfo } from './curve';
import { warnOnce } from './guard';
import { tallyId } from './ids';
import { coastName, currentCoast, numbered } from './lanterns';
import { clock, today } from './ports';
import { COLL, RAFT_DOC } from './store';
import { UNLOCKS, canonicalUnlock, isOpen, latchOf, mentionable, nextUnlocks, raftDayOf, unlockDef } from './unlocks';
import type {
  BondView, Lantern, LanternsView, LedgerEntry, MemberTally, RaftTally, SealDoc, UnlockDef, UnlockId, UnlocksDoc, UnlockView, WalletView,
} from './types';

/** My day label; re-renders when the day turns over. */
export function useEconomyDay(): string {
  return useSyncExternalStore((cb) => clock().onRollover(cb), today, today);
}

export interface DayTallies {
  mine: MemberTally | undefined;
  raft: RaftTally | undefined;
  /** The Raft has earned all the repeatable Bond XP of today. */
  xpFull: boolean;
  ready: boolean;
}

export function useDayTallies(): DayTallies {
  const { me } = useSession();
  const day = useEconomyDay();
  const { docs, loading } = useCollection<MemberTally & RaftTally>(COLL.tally);
  return useMemo(() => {
    const at = (scope: string) => docs.find((doc) => doc.id === tallyId(scope, day))?.data;
    const raft = at(RAFT_DOC);
    return { mine: me ? at(me.id) : undefined, raft, xpFull: (raft?.x ?? 0) >= CAPS.bondXpPerRaftDay, ready: !loading };
  }, [docs, loading, day, me]);
}

/** The purse the two share, and whether my own Shells for today are all in. */
export function useWallet(): WalletView {
  const wallet = usePlatformWallet();
  const { mine, ready } = useDayTallies();
  const resting = (mine?.s ?? 0) >= CAPS.shellsPerMemberDay;
  return useMemo(
    () => ({ shells: wallet.shells, pearls: wallet.pearls, resting, ready: ready && !wallet.loading }),
    [wallet.shells, wallet.pearls, wallet.loading, resting, ready],
  );
}

export function useBond(): BondView {
  const { xp } = usePlatformWallet();
  return useMemo(() => bondInfo(xp), [xp]);
}

/** Days since the Raft was made; re-renders when that number changes (its own 24 hour rhythm, not midnight). */
function useRaftDay(): number {
  const { space } = useSession();
  const createdAt = space?.createdAt ?? now();
  const [day, setDay] = useState(() => raftDayOf(createdAt, now()));
  useEffect(() => {
    const update = (): void => setDay(raftDayOf(createdAt, now()));
    update();
    const timer = setTimeout(update, createdAt + (day + 1) * DAY_MS - now() + 500);
    return () => clearTimeout(timer);
  }, [createdAt, day]);
  return day;
}

interface Ladder {
  level: number;
  raftDay: number;
  createdAt: number;
  latched: UnlocksDoc | undefined;
}
function useLadder(): Ladder {
  const { level } = useBond();
  const raftDay = useRaftDay();
  const { space } = useSession();
  const { data } = useDoc<UnlocksDoc>(COLL.unlocks, RAFT_DOC);
  const createdAt = space?.createdAt ?? 0;
  return useMemo(() => ({ level, raftDay, createdAt, latched: data }), [level, raftDay, createdAt, data]);
}

/** Is a rung of the ladder open? An id nobody knows is open: a gate must never close something by mistake. */
export function useUnlock(id: UnlockId): UnlockView {
  const { level, raftDay, createdAt, latched } = useLadder();
  return useMemo(() => {
    const def = unlockDef(id);
    if (!def) {
      warnOnce(`useUnlock("${id}"): no such unlock, treating it as open`);
      return { open: true, rule: { level: 0, day: 0 } };
    }
    const rule = { level: def.level, day: def.day };
    const latch = latchOf(latched, canonicalUnlock(id));
    if (isOpen(def, level, raftDay, latched)) return { open: true, rule, ...(latch ? { openedAt: latch.at } : {}) };
    return { open: false, rule, opensOn: createdAt + def.day * DAY_MS };
  }, [id, level, raftDay, createdAt, latched]);
}

/** The ladder as this person may hear of it: what is about Pearls waits until the partner has joined. */
export function useUnlocks(): { opened: UnlockDef[]; next: UnlockDef[] } {
  const { level, raftDay, latched } = useLadder();
  const solo = !useSession().partner;
  return useMemo(
    () => ({
      opened: mentionable(UNLOCKS, solo).filter((def) => isOpen(def, level, raftDay, latched)),
      next: nextUnlocks(level, raftDay, latched, solo),
    }),
    [level, raftDay, latched, solo],
  );
}

/** A pouch for me that is still being paid for, or was taken back before I opened it, never happened to me. */
const unseenPouch = (entry: LedgerEntry, memberId: string | undefined): boolean =>
  entry.kind === 'pouch' && entry.giftTo === memberId && (entry.state !== 'done' || Boolean(entry.undoneAt));

/** Receipts I may see, newest first. Gifts the partner bought are private to them and never arrive here. */
export function useLedger(o?: { moduleId?: string; limit?: number }): LedgerEntry[] {
  const { docs } = useCollection<LedgerEntry>(COLL.ledger);
  const { docs: seals } = useCollection<SealDoc>(COLL.seals);
  const memberId = useSession().me?.id;
  const moduleId = o?.moduleId;
  const limit = o?.limit;
  return useMemo(() => {
    const sealed = new Set(seals.map((doc) => doc.id));
    const all = docs
      .map((doc) => (doc.data && sealed.has(doc.id) ? { ...doc.data, sealed: true as const } : doc.data))
      .filter((entry) => entry && entry.state !== 'void' && !unseenPouch(entry, memberId) && (!moduleId || entry.moduleId === moduleId))
      .sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
    return limit === undefined ? all : all.slice(0, limit);
  }, [docs, seals, memberId, moduleId, limit]);
}

/** Pouches nobody has opened yet: for me, and from me. */
export function useGifts(): { waiting: LedgerEntry[]; sent: LedgerEntry[] } {
  const { me } = useSession();
  const entries = useLedger();
  return useMemo(() => {
    const closed = entries.filter((e) => e.kind === 'pouch' && e.state === 'done' && e.pouch === 'sent' && !e.undoneAt);
    return { waiting: closed.filter((e) => e.giftTo === me?.id), sent: closed.filter((e) => e.by === me?.id) };
  }, [entries, me?.id]);
}

export function useLanterns(): LanternsView {
  const { docs } = useCollection<Lantern>(COLL.lanterns);
  const { open } = useUnlock(LANTERN.unlockId);
  return useMemo(() => {
    const items: Lantern[] = numbered(docs.map((doc) => doc.data).filter(Boolean));
    const { coast, inCoast } = currentCoast(items.length);
    return { total: items.length, coast, coastName: coastName(coast), inCoast, items, open };
  }, [docs, open]);
}
