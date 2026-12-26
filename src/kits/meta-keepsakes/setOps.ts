// Finding, joining and buying (spec 4.9 to 4.12). The rules are in sets.ts; this file writes.
import { COLL, ITEM_VALUE, KIT, SPARE_VALUE } from './config';
import type { CardStore } from './cards';
import type { Core } from './core';
import {
  canJoin, drawIdFor, findable, isFound, isHalves, isKept, isOpenHalf, lostDraws, pickMissing, pickSpare, twinOf, winnerOf,
} from './sets';
import { t } from './strings';
import type { World } from './world';
import { UnknownItemError, UnknownSetError } from './types';
import type { BuyHalfResult, CollectResult, Draw, ItemState, MemberId, SetDef, SetItem } from './types';

export const UNDO_MS = 8000;
const setLink = (setId: string): string => `/logbook/sets/${setId}`;
const buyKey = (drawId: string): string => `${KIT}:buy:${drawId}`;
const joinTag = (setId: string, pair: string): string => `${KIT}:join:${setId}:${pair}`;

export interface SetStore {
  collect(setId: string, o?: { seed?: string }): Promise<CollectResult>;
  /** The write itself, for callers that have already loaded everything. */
  drawNew(def: SetDef, drawId: string): SetItem | undefined;
  trade(itemId: string, forItemId: string): Promise<boolean>;
  buyHalf(itemId: string): Promise<BuyHalfResult>;
  /** Puts a bought half back and returns the Shells, while it still lies in the pool. Rejects without a signal. */
  undoBuy(itemId: string, drawId: string): Promise<boolean>;
  canFind(setId: string, memberId?: MemberId): boolean;
  ackSetReward(setId: string): Promise<void>;
  /** Marks every full set complete, tells the feed, keeps the page. */
  completeFull(): Promise<void>;
  /** Turns my lost draws into Shells; returns what I got for each. */
  settleCollisions(): Promise<number[]>;
}

export function createSets(core: Core, cards: CardStore): SetStore {
  const { db, ports, registry } = core;

  const known = (setId: string): SetDef => {
    const def = registry.set(setId);
    if (!def) throw new UnknownSetError(setId);
    return def;
  };
  /** A picture with the clock of this very moment. */
  const worldNow = (): World => {
    const world = core.world();
    if (!world) throw new Error('The Logbook needs a signed-in session');
    return world;
  };

  function writeDraw(world: World, def: SetDef, item: SetItem, drawId: string, draw: Draw): void {
    core.fire('a find', db.merge(COLL.items, item.id, { setId: def.id, draws: { [drawId]: draw } }));
    if (world.set(def.id)?.startedAt === undefined) {
      core.fire('a find', db.merge(COLL.sets, def.id, { startedAt: draw.at }));
    }
    const twin = twinOf(def, item);
    if (item.pair !== undefined && twin && world.ambient.open.sets && canJoin(def, item, twin, (id) => core.world()?.item(id))) {
      core.fire('a notice', ports.notice({
        tag: joinTag(def.id, item.pair), title: t('notice.join.title'), body: t('notice.join.body', { find: item.name }),
        link: setLink(def.id),
      }));
    }
  }

  function drawNew(def: SetDef, drawId: string): SetItem | undefined {
    const world = worldNow();
    const ctx = world.setContext(def);
    const item = pickMissing(def, findable(def, ctx), ctx, world.who.spaceId);
    if (item) writeDraw(world, def, item, drawId, { by: world.who.me, at: ports.now(), via: 'find' });
    return item;
  }

  function describe(def: SetDef, item: SetItem, drawId: string, rest: { isNew: boolean; repeat: boolean }): CollectResult {
    const world = worldNow();
    const twin = twinOf(def, item);
    const joinable = twin && canJoin(def, item, twin, (id) => world.item(id)) ? twin.id : undefined;
    return {
      item, drawId, ...rest,
      setComplete: !isHalves(def) && def.items.every((i) => isFound(world.item(i.id))),
      inPool: item.half !== undefined && isFound(world.item(item.id)) && !isKept(item, world.item(item.id)),
      ...(joinable === undefined ? {} : { joinable }),
    };
  }

  async function completeFull(): Promise<void> {
    const world = worldNow();
    for (const def of registry.sets()) {
      if (world.set(def.id)?.completedAt !== undefined) continue;
      if (!def.items.every((item) => isKept(item, world.item(item.id)))) continue;
      const own = def.moduleId === KIT;
      core.fire('a finished set', db.merge(COLL.sets, def.id, {
        completedAt: ports.now(), ...(own ? { rewardDelivered: true } : {}),
      }));
      if (world.ambient.open.sets) {
        core.fire('the feed', ports.post({
          line: t.any('feed.set', { title: def.title }, { seed: def.id }), icon: def.items[0]!.icon, link: setLink(def.id),
          key: `${KIT}:set:${def.id}`, actor: 'raft',
        }));
      }
      if (own) await cards.keepSet(world, def);
    }
  }

  return {
    drawNew,
    completeFull,
    async collect(setId, o = {}) {
      await core.load();
      const def = known(setId);
      const world = worldNow();
      const seeded = o.seed !== undefined;
      const drawId = seeded ? drawIdFor(setId, o.seed!) : ports.newId();
      if (seeded) {
        const before = def.items.find((item) => world.item(item.id)?.draws?.[drawId]);
        if (before) {
          return describe(def, before, drawId, { isNew: winnerOf(world.item(before.id))?.drawId === drawId, repeat: true });
        }
      }
      const item = drawNew(def, drawId);
      if (item) {
        const result = describe(def, item, drawId, { isNew: true, repeat: false });
        if (result.setComplete) await completeFull();
        return result;
      }
      const spare = pickSpare(def, drawId);
      const value = SPARE_VALUE[spare.rarity ?? 'common'];
      const paid = await ports.pay({ key: `${KIT}:spare:${drawId}:${world.who.me}`, reason: `A spare: ${spare.name}`, shells: value });
      return {
        ...describe(def, spare, drawId, { isNew: false, repeat: paid.duplicate }),
        shellsInstead: paid.duplicate ? value : paid.shells,
      };
    },
    async trade(itemId, forItemId) {
      await core.load();
      const a = registry.item(itemId);
      const b = registry.item(forItemId);
      if (!a) throw new UnknownItemError(itemId);
      if (!b) throw new UnknownItemError(forItemId);
      const world = worldNow();
      if (a.set.id !== b.set.id || !canJoin(a.set, a.item, b.item, (id) => world.item(id))) return false;
      const placed = { by: world.who.me, at: ports.now() };
      core.fire('a join', db.mergeAll([a, b].map(({ item }) => ({ coll: COLL.items, id: item.id, patch: { placed } }))));
      core.fire('a notice', ports.resolveNotice(joinTag(a.set.id, a.item.pair!)));
      if (world.ambient.open.sets) {
        // One line a day is enough, however many halves were joined.
        core.fire('the feed', ports.post({
          line: t.any('feed.join', { name: a.item.name }, { seed: a.item.id }), icon: a.item.icon, link: setLink(a.set.id),
          key: `${KIT}:join:${ports.dayOf(ports.now())}`, actor: 'raft',
        }));
      }
      await completeFull();
      return true;
    },
    async buyHalf(itemId): Promise<BuyHalfResult> {
      await core.load();
      const entry = registry.item(itemId);
      if (!entry) throw new UnknownItemError(itemId);
      const { set: def, item } = entry;
      const world = worldNow();
      if (isFound(world.item(itemId))) return { ok: false, reason: 'already-found' };
      if (!isOpenHalf(def, item, world.setContext(def))) return { ok: false, reason: 'not-open' };
      const drawId = ports.newId();
      const paid = await ports.spend(ITEM_VALUE[item.rarity ?? 'common'], t(`sets.${item.half ?? 'left'}`, { name: item.name }), buyKey(drawId));
      if (paid !== 'ok') return { ok: false, reason: paid };
      const at = ports.now();
      writeDraw(worldNow(), def, item, drawId, { by: world.who.me, at, via: 'bought', ledgerId: drawId });
      return { ok: true, ledgerId: drawId, undoUntil: at + UNDO_MS };
    },
    async undoBuy(itemId, drawId) {
      const state = db.get(COLL.items, itemId)?.data as ItemState | undefined;
      const draw = state?.draws?.[drawId];
      const entry = registry.item(itemId);
      if (!entry || draw?.via !== 'bought' || state?.placed !== undefined) return false;
      const { item, set: def } = entry;
      // Money first: it needs a signal, and without one the half simply stays.
      if (!(await ports.refund(buyKey(drawId)))) return false;
      await db.merge(COLL.items, itemId, { draws: { [drawId]: null } });
      // Nothing left to join: the partner's notice about this pair goes too.
      const twin = twinOf(def, item);
      if (item.pair !== undefined && !(twin && canJoin(def, item, twin, (id) => core.world()?.item(id)))) {
        core.fire('a notice', ports.resolveNotice(joinTag(def.id, item.pair)));
      }
      return true;
    },
    canFind(setId, memberId) {
      const world = core.world();
      const def = registry.set(setId);
      if (!world || !def) return false;
      return findable(def, { ...world.setContext(def), me: memberId ?? world.who.me }).length > 0;
    },
    async ackSetReward(setId) {
      await core.load();
      known(setId);
      if (core.world()?.set(setId)?.rewardDelivered) return;
      await db.merge(COLL.sets, setId, { rewardDelivered: true });
    },
    async settleCollisions() {
      const world = worldNow();
      const got: number[] = [];
      for (const { id } of db.list(COLL.items)) {
        for (const { drawId, draw } of lostDraws(world.item(id), world.who.me)) {
          const item = registry.item(id)?.item;
          const rarity = item?.rarity ?? 'common';
          if (draw.via === 'bought') {
            // Paid for, so all of it comes back. Undo uses the same receipt, so it can never come back twice.
            let back: boolean;
            try {
              back = await ports.refund(buyKey(drawId));
            } catch (error) {
              ports.report('giving a price back', error);
              continue; // the next run tries again
            }
            await db.merge(COLL.items, id, { comp: { [drawId]: true } });
            if (back) got.push(ITEM_VALUE[rarity]);
            continue;
          }
          // A find becomes half its value.
          const shells = SPARE_VALUE[rarity];
          await ports.pay({ key: `${KIT}:spare:${drawId}:${world.who.me}`, reason: `Found twice: ${item?.name ?? 'a find'}`, shells });
          await db.merge(COLL.items, id, { comp: { [drawId]: true } });
          got.push(shells);
        }
      }
      return got;
    },
  };
}
