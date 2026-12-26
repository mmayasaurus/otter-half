// IdentityPort on today's session API. What the server cannot do yet (remove one member, hand out the current code
// again, say why a phone was signed out) is bridged here and nowhere else; docs/requests/meta-onboarding--identity.md
// asks for the real thing, and testing/contract.ts is what a replacement must pass.
import { useMemo, useSyncExternalStore } from 'react';
import { ApiError, db, now, session, useCollection, useSession } from '@/core/sdk';
import { getPref, setPref, usePref } from '@/core/prefs';
import { RAFT_SHAPE, parseCode } from '../codes';
import { COLL, CONFIRM_ID, JOURNEY_ID, PREFS, type ConfirmDoc, type JourneyDoc } from '../docs';
import { no, ok, type CodeTicket, type IdentityPort, type MemberSetup, type RaftInfo, type Res } from '../ports';
import type { JoinFailure, MemberId } from '../types';
import { isServerTrouble, joinFailure, retryTime } from './errors';
import { keepOtter, saveKeptOtter, sendable } from './otter';
import { trialMark, raftOf, type JourneyFacts } from './raft';

type Look = Parameters<typeof session.createSpace>[0];
const toInit = (me: MemberSetup): Look => ({ name: me.name, color: me.color, otter: sendable(me.otter) });

// ---- a Raft being swapped for a fresh one: nobody may look at the session in between ----
let swapping = false;
const watchers = new Set<() => void>();
const setSwapping = (on: boolean): void => {
  swapping = on;
  watchers.forEach((fn) => fn());
};
const subscribeSwap = (fn: () => void): (() => void) => {
  watchers.add(fn);
  return () => void watchers.delete(fn);
};

const factsNow = (): JourneyFacts => ({
  loading: db.isLoading(COLL.journey),
  journey: db.get<JourneyDoc>(COLL.journey, JOURNEY_ID)?.data ?? undefined,
  confirm: db.get<ConfirmDoc>(COLL.journey, CONFIRM_ID)?.data ?? undefined,
});
const raftNow = (): RaftInfo | null => raftOf(session.get(), factsNow(), swapping) ?? null;

function useRaft(): RaftInfo | null | undefined {
  const current = useSession();
  const { docs, loading } = useCollection<JourneyDoc | ConfirmDoc>(COLL.journey);
  const busy = useSyncExternalStore(subscribeSwap, () => swapping, () => false);
  return useMemo(() => {
    const at = (id: string) => docs.find((d) => d.id === id)?.data ?? undefined;
    return raftOf(current, { loading, journey: at(JOURNEY_ID) as JourneyDoc | undefined, confirm: at(CONFIRM_ID) as ConfirmDoc | undefined }, busy);
  }, [current, docs, loading, busy]);
}

// ---- the code: the server only says it once, so this phone keeps it ----
interface StoredTicket extends CodeTicket { raftId: string }
const live = (stored: StoredTicket | null, raftId: string | undefined): CodeTicket | null =>
  stored && stored.raftId === raftId && stored.expiresAt > now() ? { code: stored.code, expiresAt: stored.expiresAt } : null;
const roomLeft = (): boolean => (session.get().space?.members.length ?? 2) < 2;

function useCode(): CodeTicket | null {
  const { space } = useSession();
  const [stored] = usePref<StoredTicket | null>(PREFS.ticket, null);
  const room = (space?.members.length ?? 2) < 2;
  return useMemo(() => (room ? live(stored, space?.id) : null), [stored, space?.id, room]);
}

/** Dissolves the Raft and starts a new one as the same me. ops/restart.ts looks after everything that was in it. */
async function restart(memberId: MemberId): Promise<Res<void, 'already-confirmed' | 'gone' | 'offline'>> {
  try {
    await db.fetch(COLL.journey); // my other phone may have said yes a moment ago
    const raft = raftNow();
    const mine = raft?.members.find((m) => m.id === raft.me);
    if (!raft || !mine || !raft.members.some((m) => m.id === memberId)) return no('gone');
    if (raft.confirmedMemberId === memberId || raft.me !== raft.firstAboard) return no('already-confirmed');
    if (!navigator.onLine) return no('offline');
    setSwapping(true);
    await session.deleteSpace();
    await session.createSpace(toInit(mine), { name: raft.name });
    saveKeptOtter();
    return ok(undefined);
  } catch (err) {
    if (isServerTrouble(err)) return no('offline');
    throw err;
  } finally {
    setSwapping(false);
  }
}

/** After too many tries the server says when it will listen again; looking and joining share that pause. */
let pausedUntil: number | undefined;
function refused(err: unknown): { ok: false; reason: JoinFailure } {
  pausedUntil = retryTime(err, now());
  return no(joinFailure(err));
}

export const identity: IdentityPort = {
  useRaft,
  raft: raftNow,
  useRemoved: () => {
    const { status } = useSession();
    const [trial] = usePref<string | null>(PREFS.unconfirmed, null);
    return status === 'signed-out' && Boolean(trial);
  },
  clearRemoved: () => setPref(PREFS.unconfirmed, null),
  async createRaft({ raftName, me }) {
    try {
      await session.createSpace(toInit(me), { name: raftName });
      keepOtter(me.otter);
      saveKeptOtter();
      return ok(undefined);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'invalid') return no('invalid');
      if (isServerTrouble(err)) return no('offline');
      throw err;
    }
  },
  currentCode: async () => ok(roomLeft() ? live(getPref<StoredTicket | null>(PREFS.ticket, null), session.get().space?.id) : null),
  useCode,
  async mintCode() {
    const space = session.get().space;
    if (!space || !roomLeft()) return no('full');
    try {
      const ticket = await session.invite();
      const code = parseCode(ticket.code) ?? ticket.code;
      setPref<StoredTicket>(PREFS.ticket, { raftId: space.id, code, expiresAt: ticket.expiresAt });
      return ok({ code, expiresAt: ticket.expiresAt });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'raft_full') return no('full');
      if (isServerTrouble(err)) return no('offline');
      throw err;
    }
  },
  async peekCode(code) {
    try {
      return ok(await session.peek(code));
    } catch (err) {
      // A Worker from before codes could be looked at: the join itself will tell.
      if (err instanceof ApiError && err.status === 404) return ok(null);
      return refused(err);
    }
  },
  async joinByCode({ code, me }) {
    try {
      const space = await session.joinSpace(code, toInit(me));
      keepOtter(me.otter);
      saveKeptOtter();
      setPref(PREFS.unconfirmed, space.id); // cleared by watchTrial() if nobody needs to say yes
      return ok(undefined);
    } catch (err) {
      return refused(err);
    }
  },
  retryAt: () => pausedUntil,
  async confirmPartner(memberId) {
    const raft = raftNow();
    if (!raft || !raft.members.some((m) => m.id === memberId)) return no('gone');
    try {
      await db.update<ConfirmDoc>(COLL.journey, CONFIRM_ID, (cur) => cur ?? { memberId, by: raft.me });
      return ok(undefined);
    } catch (err) {
      if (isServerTrouble(err)) return no('offline');
      throw err;
    }
  },
  removal: 'restart',
  removeUnconfirmedMember: restart,
  async linkPhone() {
    try {
      const { code, expiresAt } = await session.linkDevice();
      return ok({ code: parseCode(code) ?? code, expiresAt });
    } catch (err) {
      if (isServerTrouble(err)) return no('offline');
      throw err;
    }
  },
  async leaveSoloRaft() {
    const { space } = session.get();
    if (!space || space.members.length !== 1) return no('not-solo');
    setSwapping(true); // whoever called this creates or joins a Raft next
    try {
      await session.deleteSpace();
      return ok(undefined);
    } catch (err) {
      if (isServerTrouble(err)) return no('offline');
      throw err;
    } finally {
      setSwapping(false);
    }
  },
  async updateMe(patch) {
    try {
      const { otter, ...rest } = patch;
      await session.updateMe({ ...rest, ...(otter === undefined ? null : { otter: sendable(otter) }) });
      return ok(undefined);
    } catch (err) {
      if (isServerTrouble(err)) return no('offline');
      throw err;
    }
  },
  codeShape: RAFT_SHAPE,
};

/** Remembers on this phone that I am aboard on trial, so that a sudden sign-out can be explained kindly. */
export function watchTrial(): () => void {
  let loaded = '';
  const check = (): void => {
    const raft = raftNow();
    if (!raft || db.isLoading(COLL.journey)) return;
    // A first read can come from an empty cache: wait for the server's answer once.
    if (loaded !== raft.id) {
      loaded = raft.id;
      void db.fetch(COLL.journey).then(check, () => {});
      return;
    }
    const next = trialMark(raft, db.get<JourneyDoc>(COLL.journey, JOURNEY_ID)?.data ?? undefined);
    if (next !== undefined && getPref<string | null>(PREFS.unconfirmed, null) !== next) setPref(PREFS.unconfirmed, next);
  };
  const stops = [session.subscribe(check), db.subscribe(COLL.journey, check)];
  return () => stops.forEach((stop) => stop());
}
