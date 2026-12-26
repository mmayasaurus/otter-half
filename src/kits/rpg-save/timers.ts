// Things that take a while: errands, plots, crafts. They finish by the clock and wait for whoever opens them first.
import { resolveTimed } from '@/kits/rpg-engine';
import type { Bundle, MemberId, TimedTask } from '@/kits/rpg-engine';
import { celebrate, deriveGrant } from './bundle';
import { DOC_V } from './constants';
import { loadContent, myId, theCampaign } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { recipients } from './runs';
import { checkKey } from './store';
import type { ReceiptDoc, RpgApi, TimerDoc } from './types';

export const TWO_KEY = 'two-key';

const asTask = (t: TimerDoc): TimedTask => ({
  kind: t.kind, startedAt: t.startedAt, durationMs: t.durationMs, seedKey: t.seedKey, payload: t.payload, ...(t.sendOff ? { sendOff: true } : {}),
});
const recipientOf = (t: TimerDoc): 'each' | MemberId => {
  const to = (t.payload as { to?: unknown } | null)?.to;
  return typeof to === 'string' ? to : 'each';
};

export function timersApi(x: Ctx): Pick<RpgApi, 'startTimer' | 'sendOff' | 'claimTimer'> {
  const { store, env } = x;
  const theTimer = (id: string): { id: string; rev: number; data: TimerDoc; pending: boolean } => {
    const snap = store.read<TimerDoc>('timers', id);
    if (!snap) throw new RpgError('not-found', `timer ${id}`);
    return snap;
  };

  return {
    async startTimer(t) {
      const me = myId(x);
      if (t.kind === TWO_KEY) throw new RpgError('invalid', 'a two-key craft starts with pledge');
      if (!Number.isFinite(t.durationMs) || t.durationMs < 0) throw new RpgError('invalid', 'a duration');
      const id = t.id === undefined ? env.newId() : checkKey(t.id);
      return store.tx<string>({
        derive: () => {
          if (store.read('timers', id)) return { ops: [], result: id };
          const doc: TimerDoc = {
            v: DOC_V.timers, id, ownerId: me, kind: t.kind, startedAt: env.now(), durationMs: Math.floor(t.durationMs), seedKey: t.seedKey,
            payload: t.payload ?? {}, status: 'running',
          };
          return { ops: [store.cas('timers', id, doc, undefined)], result: id };
        },
      });
    },
    async sendOff(timerId) {
      const me = myId(x);
      return store.tx<void>({
        derive: () => {
          const timer = theTimer(timerId);
          const t = timer.data;
          if (t.ownerId === me) throw new RpgError('not-yours', 'a send-off comes from the other one');
          if (t.sendOff) return { ops: [], result: undefined };
          const at = env.now();
          if (t.status !== 'running' || at >= t.startedAt + t.durationMs) throw new RpgError('stale', 'already home');
          return { ops: [store.cas('timers', timerId, { ...t, sendOff: { by: me, at } }, timer)], result: undefined };
        },
      });
    },
    async claimTimer(timerId) {
      const me = myId(x);
      const key = checkKey(`timer.${timerId}`);
      const c = await loadContent(x);
      return store.tx<Bundle | null>({
        key,
        hit: (r: ReceiptDoc) => claimedBundle(x, timerId, r),
        derive: () => {
          const timer = theTimer(timerId);
          const t = timer.data;
          if (t.kind === TWO_KEY) throw new RpgError('invalid', 'the second half finishes this one');
          if (t.status === 'claimed') return { ops: [], result: {} };
          const at = env.now();
          const { done, rewards = {} } = resolveTimed(asTask(t), at, c);
          if (!done) return { ops: [], result: null };
          const camp = theCampaign(x);
          const g = deriveGrant(x, c, {
            key, bundle: rewards, camp: camp.data, to: recipients(x, camp.data, recipientOf(t)), roll: { scope: 'timer', id: timerId },
            foundBy: t.ownerId, chapterId: camp.data.chapterId, xp: rewards.xp ?? 0, took: [me],
          });
          return {
            ops: [
              store.cas('timers', timerId, { ...t, status: 'claimed', claimed: { by: me, at, receiptKey: key } }, timer), ...g.ops,
              ...(g.camp !== camp.data ? [store.cas('campaign', 'main', g.camp, camp)] : []),
              store.receipt(key, 'timer', { receipt: g.receipt }),
            ],
            result: rewards,
            after: () => celebrate(x, g.receipt),
          };
        },
      });
    },
  };

  /** The second caller gets what the first one unpacked: the rewards are keyed, so they come out the same. */
  function claimedBundle(ctx: Ctx, timerId: string, r: ReceiptDoc): Bundle {
    const t = ctx.store.get<TimerDoc>('timers', timerId);
    const c = ctx.env.content.get();
    if (t && c) return resolveTimed(asTask(t), t.claimed?.at ?? ctx.env.now(), c).rewards ?? {};
    return { mats: r.receipt?.mats[myId(ctx)] ?? {} };
  }
}
