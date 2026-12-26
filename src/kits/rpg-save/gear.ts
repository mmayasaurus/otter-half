// The Kitbag: grants, prices in materials, and everything done to one item.
import type { BatchOp } from '@/core/sdk';
import { breakdownYield, upgradeCost } from '@/kits/rpg-engine';
import type { Bundle, ItemInstance, ItemSeed, MemberId, Slot } from '@/kits/rpg-engine';
import { celebrate, deriveGrant, emptyReceipt, fromReceipt } from './bundle';
import { canAfford, cleanCost, loadContent, matOps, myId, theCampaign, yarnOp } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { recipients } from './runs';
import { checkKey } from './store';
import type { GrantReceipt, HeroDoc, ReceiptDoc, RpgApi } from './types';
import { t } from './strings';

const NOTE_MAX = 140;

/** An item as it can be made again: without its uid, its owner and its history. */
export function seedOf(item: ItemInstance): ItemSeed {
  const { v: _v, uid: _uid, ownerId: _owner, foundBy: _by, foundAt: _at, twinOf: _twin, ...seed } = item;
  return seed;
}

const madeOf = (b: Bundle): 'item' | 'other' => (b.items?.length ? 'item' : 'other');

type Part = Pick<RpgApi, 'grant' | 'spendMaterials' | 'exchange' | 'equip' | 'gift' | 'breakDown' | 'upgrade'>;

export function gearApi(x: Ctx): Part {
  const { store, env, read } = x;

  function myItem(uid: string): { id: string; rev: number; data: ItemInstance; pending: boolean } {
    const snap = store.read<ItemInstance>('items', uid);
    if (!snap) throw new RpgError('not-found', `item ${uid}`);
    if (snap.data.ownerId !== read.me()) throw new RpgError('not-yours');
    return snap;
  }
  const isWorn = (h: HeroDoc | undefined, uid: string): boolean => Object.values(h?.equip ?? {}).includes(uid);
  const isPledged = (uid: string): boolean => read.timers('two-key')
    .some((p) => p.status === 'running' && (p.payload as { what?: unknown; uid?: unknown }).uid === uid);

  /** The shared half of grant and exchange: one bundle, one receipt, one batch. */
  async function give(o: {
    key: string; kind: ReceiptDoc['kind']; bundle: Bundle; to: 'each' | MemberId; cost?: Record<string, number>;
    yarn?: Parameters<RpgApi['grant']>[2] extends infer P ? NonNullable<P> extends { yarn?: infer Y } ? Y : never : never;
  }): Promise<GrantReceipt | null> {
    const me = myId(x);
    const c = await loadContent(x);
    return store.tx<GrantReceipt | null>({
      key: o.key, hit: fromReceipt,
      derive: () => {
        const camp = theCampaign(x);
        const to = recipients(x, camp.data, o.to);
        if (!to.length) throw new RpgError('not-available', 'nobody with a Tender to give this to');
        if (o.cost && !canAfford(x, me, o.cost)) return { ops: [], result: null };
        const line = o.yarn ? yarnOp(x, o.yarn) : null;
        const g = deriveGrant(x, c, {
          key: o.key, bundle: o.bundle, camp: camp.data, to, roll: { scope: 'grant', id: o.key }, foundBy: me,
          chapterId: camp.data.chapterId, xp: o.bundle.xp ?? 0, took: [me], ...(line ? { yarnId: line.id } : {}),
        });
        return {
          ops: [
            ...(o.cost ? matOps(x, me, o.cost, -1) : []), ...(line ? [line.op] : []), ...g.ops,
            ...(g.camp !== camp.data ? [store.cas('campaign', 'main', g.camp, camp)] : []),
            store.receipt(o.key, o.kind, { receipt: g.receipt, ...(o.kind === 'exchange' ? { made: madeOf(o.bundle) } : {}) }),
          ],
          result: g.receipt,
          after: () => celebrate(x, g.receipt),
        };
      },
    });
  }

  return {
    async grant(bundle, key, o = {}) {
      return (await give({ key: checkKey(`grant.${key}`), kind: 'grant', bundle, to: o.to ?? 'each', yarn: o.yarn })) ?? emptyReceipt(key);
    },
    async spendMaterials(cost, key) {
      const me = myId(x);
      const price = cleanCost(cost);
      return store.tx<boolean>({
        key: `spend.${key}`, hit: () => true,
        derive: () => (canAfford(x, me, price)
          ? { ops: [store.receipt(`spend.${key}`, 'spend'), ...matOps(x, me, price, -1)], result: true }
          : { ops: [], result: false }),
      });
    },
    exchange: async ({ key, cost, bundle, to = 'me' }) =>
      give({ key: checkKey(`x.${key}`), kind: 'exchange', bundle, cost: cleanCost(cost), to: to === 'me' ? myId(x) : 'each' }),

    async equip(slot: Slot, uid) {
      const me = myId(x);
      const c = await loadContent(x);
      await store.tx<void>({
        derive: () => {
          const h = store.read<HeroDoc>('heroes', me);
          if (!h) throw new RpgError('not-found', 'no Tender yet');
          if (uid !== null) {
            const item = myItem(uid);
            if (c.get<{ slot: Slot }>('item', item.data.baseId)?.slot !== slot) throw new RpgError('invalid', 'the wrong slot');
          }
          if ((h.data.equip[slot] ?? null) === uid) return { ops: [], result: undefined };
          const equip = { ...h.data.equip };
          if (uid === null) delete equip[slot];
          else equip[slot] = uid;
          return { ops: [store.cas('heroes', me, { ...h.data, equip }, h)], result: undefined };
        },
      });
    },

    async gift(uid, note) {
      const me = myId(x);
      const text = Array.from((note ?? '').trim()).slice(0, NOTE_MAX).join('');
      const c = await loadContent(x);
      await store.tx<void>({
        derive: () => {
          const partner = read.partner();
          if (!partner || !read.partnerHasHero()) throw new RpgError('not-available', 'no other Tender yet');
          const theirs = read.item(uid);
          if (theirs?.ownerId === partner && theirs.giftedBy === me) return { ops: [], result: undefined };
          const item = myItem(uid);
          if (isPledged(uid)) throw new RpgError('stale', 'half of a craft is waiting on it');
          const { note: _old, ...rest } = item.data;
          const camp = theCampaign(x);
          const ops: BatchOp[] = [
            store.cas('items', uid, { ...rest, ownerId: partner, giftedBy: me, ...(text ? { note: text } : {}) }, item),
            yarnOp(x, { by: me, kind: 'gift.given', chapterId: camp.data.chapterId, data: { baseId: item.data.baseId, to: partner } }).op,
          ];
          const h = store.read<HeroDoc>('heroes', me);
          if (h && isWorn(h.data, uid)) {
            const equip = Object.fromEntries(Object.entries(h.data.equip).filter(([, worn]) => worn !== uid));
            ops.push(store.cas('heroes', me, { ...h.data, equip }, h));
          }
          const name = c.get<{ name: string }>('item', item.data.baseId)?.name ?? 'something small';
          return {
            ops, result: undefined,
            after: () => x.moments.tell('gift', { link: x.links.gear(uid), line: t('tell.gift.body', { hero: read.hero(me)?.name ?? '', item: name }) }),
          };
        },
      });
    },

    async breakDown(uid) {
      const me = myId(x);
      const key = `break.${uid}`;
      const c = await loadContent(x);
      return store.tx<Bundle>({
        key, hit: (r) => ({ mats: r.receipt?.mats[me] ?? {} }),
        derive: () => {
          const item = myItem(uid);
          if (isWorn(read.hero(me), uid)) throw new RpgError('stale', 'take it off first');
          if (isPledged(uid)) throw new RpgError('stale', 'half of a craft is waiting on it');
          const mats = breakdownYield(item.data, c);
          if (!Object.keys(mats).length) throw new RpgError('invalid', 'this one cannot be broken down');
          return {
            ops: [
              store.casDel('items', item), ...matOps(x, me, mats, 1),
              store.receipt(key, 'break', { item: seedOf(item.data), receipt: { ...emptyReceipt(key, read.level()), mats: { [me]: mats }, took: [me] } }),
            ],
            result: { mats },
          };
        },
      });
    },

    async upgrade(uid) {
      const me = myId(x);
      const c = await loadContent(x);
      return store.tx<boolean>({
        derive: () => {
          const item = myItem(uid);
          const cost = upgradeCost(item.data, c);
          if (!cost || cost.twoKey) throw new RpgError('invalid', 'not a one-key step');
          if (isPledged(uid)) throw new RpgError('stale', 'half of a craft is waiting on it');
          if (read.stationLevel('workbench') < cost.workbench) throw new RpgError('not-available', `Workbench ${cost.workbench}`);
          if (!canAfford(x, me, cost.mats)) return { ops: [], result: false };
          const plus = (item.data.plus + 1) as ItemInstance['plus'];
          return {
            ops: [
              store.cas('items', uid, { ...item.data, plus }, item), store.receipt(`up.${uid}.${plus}`, 'upgrade'),
              ...matOps(x, me, cost.mats, -1),
            ],
            result: true,
          };
        },
      });
    },
  };
}
