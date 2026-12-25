// Puts the parts together for one phone. The app has one (live.ts); tests make two.
import { makeAsks } from './asks';
import type { Asks } from './asks';
import { makeBoot } from './boot';
import type { Boot } from './boot';
import { makeCache } from './cache';
import type { GoodsDeps } from './deps';
import { makeGifts } from './gifts';
import { makeInventory } from './inventory';
import { makePurchases } from './purchase';
import type { Purchases } from './purchase';
import { makeWishes } from './wishes';

export function createGoods(d: GoodsDeps) {
  const cache = makeCache(d.db);
  const busy = { count: 0 };
  const boot: Boot = makeBoot(d, cache, () => busy.count > 0);
  const getBoot = (): Boot => boot;
  const purchases: Purchases = makePurchases(d, cache, getBoot, () => asks.create, busy);
  const asks: Asks = makeAsks(d, cache, getBoot, () => purchases);
  return {
    deps: d, cache, boot, asks, purchases,
    inventory: makeInventory(d, cache, boot), gifts: makeGifts(d, cache, getBoot), wishes: makeWishes(d, cache, getBoot),
  };
}
export type Goods = ReturnType<typeof createGoods>;
