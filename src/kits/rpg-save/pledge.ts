// Two-key crafts: one partner starts and pays their half, the other brings the second. They wait as long as they like.
import type { BatchOp } from '@/core/sdk';
import type { Bundle, Id, ItemInstance, MemberId } from '@/kits/rpg-engine';
import { celebrate, checkBundle, deriveGrant, emptyReceipt, fromReceipt } from './bundle';
import { DOC_V } from './constants';
import { canAfford, cleanCost, loadContent, matOps, myId, theCampaign, yarnOp } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { recipients } from './runs';
import { checkKey } from './store';
import { TWO_KEY } from './timers';
import type { GrantReceipt, RpgApi, TimerDoc } from './types';

const MODULE = 'rpg-gear';

export interface PledgePayload {
  /** What the caller calls it. */
  craft: Id;
  starter: MemberId; myCost: Record<Id, number>; partnerCost: Record<Id, number>; bundle: Bundle;
  halves: Record<MemberId, number>;
  [more: string]: unknown;
}

export function pledgeApi(x: Ctx): Pick<RpgApi, 'pledge' | 'addHalf' | 'cancelPledge'> {
  const { store, env, read } = x;
  const thePledge = (id: string): { snap: { id: string; rev: number; data: TimerDoc; pending: boolean }; p: PledgePayload } => {
    const snap = store.read<TimerDoc>('timers', id);
    if (!snap || snap.data.kind !== TWO_KEY) throw new RpgError('not-found', `craft ${id}`);
    return { snap, p: snap.data.payload as PledgePayload };
  };
  /** The item a two-key upgrade raises, while it is still the one that was meant. */
  function upgradeTarget(p: PledgePayload): { id: string; rev: number; data: ItemInstance; pending: boolean } | null {
    if (p.what !== 'upgrade') return null;
    const item = typeof p.uid === 'string' ? store.read<ItemInstance>('items', p.uid) : undefined;
    if (!item || item.data.ownerId !== p.starter || item.data.plus + 1 !== p.toPlus) throw new RpgError('stale', 'that item has changed');
    return item;
  }

  return {
    async pledge({ key, kind, myCost, partnerCost, bundle, payload }) {
      const me = myId(x);
      const receiptKey = checkKey(`pledge.${key}`);
      const mine = cleanCost(myCost);
      const theirs = cleanCost(partnerCost);
      checkBundle(bundle);
      await store.loadAll();
      return store.tx<string>({
        key: receiptKey, hit: (r) => r.runId ?? '',
        derive: () => {
          if (!read.partnerHasHero() || !read.hero(me)) throw new RpgError('not-available', 'it takes two Tenders');
          if (!canAfford(x, me, mine)) throw new RpgError('short');
          const at = env.now();
          const id = env.newId();
          const p: PledgePayload = { ...payload, craft: kind, starter: me, myCost: mine, partnerCost: theirs, bundle, halves: { [me]: at } };
          upgradeTarget(p);
          const doc: TimerDoc = {
            v: DOC_V.timers, id, ownerId: me, kind: TWO_KEY, startedAt: at, durationMs: 0, seedKey: `craft|${id}`, payload: p, status: 'running',
          };
          return {
            ops: [
              store.cas('timers', id, doc, undefined), ...matOps(x, me, mine, -1),
              store.receipt(receiptKey, 'pledge', { runId: id, made: bundle.items?.length || p.what === 'upgrade' ? 'item' : 'other' }),
            ],
            result: id,
            after: () => x.moments.waiting('two-key', id, x.links.gear()),
          };
        },
      });
    },

    async addHalf(pledgeId) {
      const me = myId(x);
      const key = checkKey(`craft.${pledgeId}`);
      const c = await loadContent(x);
      return store.tx<GrantReceipt | null>({
        key, hit: fromReceipt,
        derive: () => {
          const { snap, p } = thePledge(pledgeId);
          if (p.starter === me) throw new RpgError('not-yours', 'the other half is for the other one');
          if (snap.data.status !== 'running') throw new RpgError('stale');
          if (!canAfford(x, me, p.partnerCost)) return { ops: [], result: null };
          const at = env.now();
          const camp = theCampaign(x);
          const target = upgradeTarget(p);
          const both = [p.starter, me];
          const line = yarnOp(x, {
            by: 'both', kind: 'twokey.made', chapterId: camp.data.chapterId, data: { baseId: target?.data.baseId ?? p.bundle.items?.[0]?.baseId ?? p.craft },
          });
          const g = deriveGrant(x, c, {
            key, bundle: p.bundle, camp: camp.data, to: recipients(x, camp.data, typeof p.to === 'string' ? p.to : p.starter),
            roll: { scope: 'craft', id: pledgeId }, foundBy: p.starter, chapterId: camp.data.chapterId, xp: p.bundle.xp ?? 0, took: both,
            craftedBy: both, yarnId: line.id,
          });
          const ops: BatchOp[] = [
            store.cas('timers', pledgeId, {
              ...snap.data, status: 'claimed', claimed: { by: me, at, receiptKey: key }, payload: { ...p, halves: { ...p.halves, [me]: at } },
            }, snap),
            ...matOps(x, me, p.partnerCost, -1), ...g.ops, line.op,
            ...(target ? [store.cas('items', target.id, { ...target.data, plus: p.toPlus as ItemInstance['plus'], craftedBy: both }, target)] : []),
            ...(g.camp !== camp.data ? [store.cas('campaign', 'main', g.camp, camp)] : []),
            store.receipt(key, 'pledge', { receipt: g.receipt, made: target || p.bundle.items?.length ? 'item' : 'other' }),
            store.receipt(`joint.${key}`, 'joint', { joint: { pairId: key, moduleId: MODULE, members: both, claimed: {} } }),
          ];
          return {
            ops, result: g.receipt,
            after: [() => celebrate(x, g.receipt), () => x.moments.resolved(pledgeId), () => x.moments.jointAct(key, MODULE)],
          };
        },
      });
    },

    async cancelPledge(pledgeId) {
      const me = myId(x);
      const key = checkKey(`undo.${pledgeId}`);
      await store.loadAll();
      await store.tx<void>({
        key, hit: () => undefined,
        derive: () => {
          const { snap, p } = thePledge(pledgeId);
          if (p.starter !== me) throw new RpgError('not-yours');
          if (snap.data.status !== 'running') throw new RpgError('stale', 'both halves are in');
          return {
            ops: [
              store.casDel('timers', snap), ...matOps(x, me, p.myCost, 1),
              store.receipt(key, 'pledge', { made: 'other', receipt: emptyReceipt(key, read.level()) }),
            ],
            result: undefined, after: () => x.moments.resolved(pledgeId),
          };
        },
      });
    },
  };
}
