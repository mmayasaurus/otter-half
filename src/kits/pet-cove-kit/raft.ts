// Raft Up: the nightly hold, its live heartbeat, and the state both phones derive from the night document.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { channel, db, now, useSession } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify, rewards } from '@/core/services';
import { RAFT_UP_REF, logCareWith } from './care';
import { COLL, COVE, KIT_ID, PAW_CHANNEL } from './constants';
import { RAFT, REWARD_REASON, fill } from './content/copy';
import { useEngine, useLists, useMinute } from './hooks';
import { inEveningWindow, lastHolder, nightKeyIn, raftState } from './logic/raftMath';
import { raftSoloKey, settleNight } from './nights';
import { crew, crewOrNull, ensureCove, markId, memberOf, mineOf, myOtterName, nightOf, patchMember, report } from './store';
import type { LocalDay, PawMsg, RaftUpResult, RaftUpView, ServerTime } from './types';

/** A night runs 05:00–05:00 on my clock and is named for the evening's date. */
export const nightKey = (at: ServerTime): LocalDay => nightKeyIn(at);

export const eveningHourOf = (me: string): number => {
  const h = mineOf(me).eveningHour;
  return typeof h === 'number' && h >= 12 && h <= 23 ? Math.floor(h) : COVE.eveningHourDefault;
};

// ---- the heartbeat: is a second paw on the pad right now? -----------------------------------------------------

const paw = { mine: false, theirs: false };
const pawSubs = new Set<() => void>();
let fresh: ReturnType<typeof setTimeout> | null = null;
let off: (() => void) | null = null;

function setPaw(next: Partial<typeof paw>): void {
  const before = paw.mine && paw.theirs;
  Object.assign(paw, next);
  if (before !== (paw.mine && paw.theirs)) for (const fn of [...pawSubs]) fn();
}
function heard(msg: PawMsg, from: string): void {
  if (from === crewOrNull()?.me.id) return;
  if (fresh) clearTimeout(fresh);
  fresh = null;
  if (msg?.t === 'hold' || msg?.t === 'done') {
    fresh = setTimeout(() => setPaw({ theirs: false }), COVE.pawFreshMs);
    setPaw({ theirs: true });
  } else setPaw({ theirs: false });
}
function subscribePaw(cb: () => void): () => void {
  pawSubs.add(cb);
  off ??= channel<PawMsg>(PAW_CHANNEL).on(heard);
  return () => {
    pawSubs.delete(cb);
    if (pawSubs.size) return;
    off?.();
    off = null;
    if (fresh) clearTimeout(fresh);
    fresh = null;
    paw.theirs = false;
  };
}
const bothHolding = (): boolean => paw.mine && paw.theirs;
/** PawHold reports my finger here: true while pressing. */
export const pressPaw = (down: boolean): void => setPaw({ mine: down });
export const sendPaw = (t: PawMsg['t']): void => channel<PawMsg>(PAW_CHANNEL).send({ t });

// ---- holding -------------------------------------------------------------------------------------------------

/** When both of us let go within a moment of each other, give the other hold a chance to arrive. */
function waitForBoth(night: LocalDay, ms: number): Promise<void> {
  const both = (): boolean => Object.keys(nightOf(night)?.holds ?? {}).length >= 2;
  if (both()) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = db.subscribe(COLL.nights, () => { if (both()) end(); });
    const timer = setTimeout(() => end(), ms);
    const end = (): void => { stop(); clearTimeout(timer); resolve(); };
  });
}

let holding: Promise<RaftUpResult> | null = null;

async function hold(): Promise<RaftUpResult> {
  const live = bothHolding();
  await ensureCove();
  const { me, partner, ids } = crew();
  const at = now();
  const night = nightKey(at);
  if (nightOf(night)?.holds[me.id]) return { state: raftState(nightOf(night), ids, night), pearl: false };

  await logCareWith({ kind: 'ritual', source: KIT_ID, refId: RAFT_UP_REF, label: RAFT.entryLabel, share: 'full' });
  await db.merge(COLL.nights, night, { night, holds: { [me.id]: live ? { at, live: true } : { at } } });
  const until = at + COVE.asleepHours * 3_600_000;
  if ((memberOf(me.id).asleepUntil ?? 0) < until) await patchMember({ asleepUntil: until });
  void rewards.grant({ feature: KIT_ID, reason: REWARD_REASON.kelp, shells: COVE.kelpShells, key: `${KIT_ID}:kelp:${markId(night, me.id)}` })
    .catch((error: unknown) => report('the kelp Shells', error));

  if (live) await waitForBoth(night, 1500);
  const doc = nightOf(night);
  const state = raftState(doc, ids, night);
  if (state === 'rafted') {
    void settleNight(night).catch((error: unknown) => report('a rafted night', error));
    return { state, pearl: doc !== undefined && lastHolder(doc) === me.id };
  }
  if (partner) {
    void notify.partner({
      feature: 'pet-cove', kind: 'info', title: fill(RAFT.soloNotifyTitle, { name: myOtterName() }), body: RAFT.soloNotifyBody,
      link: link('pet-cove'), key: raftSoloKey(night),
    }).catch((error: unknown) => report('telling my partner', error));
  }
  return { state, pearl: false };
}

/**
 * Hold a paw for tonight. Works alone and offline; `pearl` is true only on the phone whose hold made the night
 * rafted. A second call the same night resolves with the current state. Rejects only when nobody is signed in or
 * this phone cannot store the write.
 */
export function raftUp(): Promise<RaftUpResult> {
  holding ??= hold().finally(() => { holding = null; });
  return holding;
}

export function useRaftUp(night?: LocalDay): RaftUpView {
  useEngine();
  const minute = useMinute();
  const lists = useLists([COLL.nights, COLL.mine]);
  const session = useSession();
  const both = useSyncExternalStore(subscribePaw, bothHolding, () => false);
  const base = useMemo(() => {
    const at = now();
    const current = nightKey(at);
    const key = night ?? current;
    const c = crewOrNull();
    const doc = nightOf(key);
    return {
      state: raftState(doc, c?.ids ?? [], current),
      mine: c !== null && doc?.holds[c.me.id] !== undefined,
      night: key,
      inWindow: inEveningWindow(at, c ? eveningHourOf(c.me.id) : COVE.eveningHourDefault),
    };
  }, [night, minute, lists, session]);
  return useMemo(() => ({ ...base, bothHoldingNow: both }), [base, both]);
}

/** Has my partner's paw been left on tonight's pad already? A present, so it may be shown. */
export function usePartnerPaw(): boolean {
  const minute = useMinute();
  const lists = useLists([COLL.nights]);
  const partnerId = useSession().partner?.id;
  return useMemo(() => partnerId !== undefined && nightOf(nightKey(now()))?.holds[partnerId] !== undefined, [partnerId, minute, lists]);
}

/** The one-time morning line: last night was rafted and this phone's owner has not seen it said yet. */
export function useMorningLine(): { night: LocalDay; dismiss(): void } | null {
  const minute = useMinute();
  const lists = useLists([COLL.nights, COLL.mine]);
  const session = useSession();
  const night = useMemo(() => {
    const c = crewOrNull();
    if (!c) return null;
    const last = nightKey(now() - 86_400_000);
    if (raftState(nightOf(last), c.ids, last) !== 'rafted' || mineOf(c.me.id).seen?.raftNight === last) return null;
    return last;
  }, [minute, lists, session]);
  useEffect(() => { if (night) void ensureCove(); }, [night]);
  return useMemo(() => (night ? {
    night,
    dismiss: () => void db.merge(COLL.mine, crew().me.id, { seen: { raftNight: night } }, { private: true }),
  } : null), [night]);
}
