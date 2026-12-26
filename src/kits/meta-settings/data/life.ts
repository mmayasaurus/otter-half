// Putting the Raft away (spec 4.7): thirty days' notice that either partner can call off. The state is one shared
// document, changed only with compare-and-set because either phone may change it.
import { OfflineError, db, now, session, useDoc } from '@/core/sdk';
import type { LeaveResult, LifeDoc, MemberId, RaftLife } from '../types';
import { DAY_MS, longDate } from '../platform/time';
import { sendToPartner } from '../platform/siblings';
import { str } from '../strings';

export const LIFE = 'meta-settings.life';
export const LIFE_ID = 'raft';
export const NOTICE_DAYS = 30;

const TOGETHER: RaftLife = Object.freeze({ state: 'together' });

/** Anything that is not a well-formed winding-down record reads as together. */
export function readLife(raw: unknown): RaftLife {
  if (typeof raw !== 'object' || raw === null) return TOGETHER;
  const { state, leftBy, leftAt, purgeAt } = raw as Record<string, unknown>;
  return state === 'winding-down' && typeof leftBy === 'string' && typeof leftAt === 'number' && typeof purgeAt === 'number'
    ? { state, leftBy, leftAt, purgeAt }
    : TOGETHER;
}

/** Notice given by `me` at `at`. Notice that was already given stands: its date never moves. */
export function givenNotice(raw: unknown, me: MemberId, at: number): LifeDoc {
  const life = readLife(raw);
  return { v: 1, ...(life.state === 'winding-down' ? life : { state: 'winding-down', leftBy: me, leftAt: at, purgeAt: at + NOTICE_DAYS * DAY_MS }) };
}

/** May `me` remove everything now? The one who gave notice waits for the date; the other has then agreed. */
export function mayRemove(raw: unknown, me: MemberId, at: number): 'yes' | 'not-yet' | 'changed' {
  const life = readLife(raw);
  if (life.state === 'together') return 'changed';
  return life.leftBy !== me || at >= life.purgeAt ? 'yes' : 'not-yet';
}

export function raftLife(): RaftLife {
  return readLife(db.get(LIFE, LIFE_ID)?.data);
}

export function useRaftLife(): RaftLife {
  return readLife(useDoc(LIFE, LIFE_ID).data);
}

/** What a refused step throws inside `db.update`, so that nothing is written. */
class Stopped extends Error {
  constructor(readonly reason: 'not-yet' | 'changed') {
    super(reason);
  }
}

async function online<T extends LeaveResult>(run: () => Promise<T>): Promise<T | LeaveResult> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof OfflineError) return { ok: false, reason: 'offline' };
    if (err instanceof Stopped) return { ok: false, reason: err.reason };
    throw err;
  }
}

const TAG = 'raft:life';

/**
 * Gives thirty days' notice; alone aboard, removes the Raft at once instead ('changed': a partner has just joined, so
 * nothing was removed). `erasePrivateNow` is for a later stage
 * and does nothing yet. Call it only from a confirmed hold.
 */
export function leaveRaft(_o: { erasePrivateNow: boolean }): Promise<LeaveResult> {
  const { me, partner } = session.get();
  if (!me) return Promise.resolve({ ok: false });
  return online(async () => {
    if (!partner) {
      // An empty change answers with the Raft as the server has it now: someone may have come aboard a moment ago.
      await session.updateMe({});
      if (session.get().partner) throw new Stopped('changed');
      await session.deleteSpace();
      return { ok: true };
    }
    const at = now();
    const doc = await db.update<LifeDoc>(LIFE, LIFE_ID, (cur) => givenNotice(cur, me.id, at));
    const life = readLife(doc?.data);
    if (life.state === 'winding-down' && life.leftBy === me.id && life.leftAt === at) {
      await sendToPartner({
        kind: 'raft.left', tag: TAG, link: '/settings/data', sealed: false,
        title: str('notice.partner.left.title'),
        body: str('notice.partner.left.body', { date: longDate(life.purgeAt) }),
      });
    }
    return { ok: true };
  });
}

/** Calls the notice off, whatever the date. */
export async function keepRaft(): Promise<{ ok: boolean; reason?: 'offline' }> {
  const me = session.get().me;
  if (!me) return { ok: false };
  const result = await online(async () => {
    let was = false;
    await db.update<LifeDoc>(LIFE, LIFE_ID, (cur) => {
      was = readLife(cur).state === 'winding-down';
      return was ? { v: 1, state: 'together' } : undefined;
    });
    if (was) {
      await sendToPartner({
        kind: 'raft.back', tag: TAG, link: '/settings/data', sealed: false, title: str('notice.partner.back.title'),
        body: str('notice.partner.back.body'),
      });
    }
    return { ok: true };
  });
  return result.ok ? { ok: true } : { ok: false, reason: 'offline' };
}

/**
 * Removes the Raft for both, for good. Asks the server for the notice as it stands first and stops if it was called
 * off meanwhile. Call it only from a confirmed hold: never from a timer, an effect or a retry.
 */
export function removeEverythingNow(): Promise<LeaveResult> {
  const me = session.get().me;
  if (!me) return Promise.resolve({ ok: false });
  return online(async () => {
    // A compare-and-set that changes nothing: it succeeds only against the server's current document.
    await db.update<LifeDoc>(LIFE, LIFE_ID, (cur) => {
      const may = mayRemove(cur, me.id, now());
      if (may !== 'yes' || !cur) throw new Stopped(may === 'yes' ? 'changed' : may);
      return cur;
    });
    await session.deleteSpace();
    return { ok: true };
  });
}
