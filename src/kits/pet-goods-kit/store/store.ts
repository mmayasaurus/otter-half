// Puts the parts together for one phone. The app has one (live.ts); tests make two.
import { makeAsks } from './asks';
import type { Asks } from './asks';
import { makeBoot } from './boot';
import type { Boot } from './boot';
import { makeCache } from './cache';
import type { GoodsDeps } from './deps';
import { makeGifts } from './gifts';
import { makeGrants } from './grants';
import { makeHeld } from './held';
import { makeInventory } from './inventory';
import { makePurchases } from './purchase';
import type { Purchases } from './purchase';
import { makeWhenBack } from './retry';
import { makeWishes } from './wishes';

export function createGoods(d: GoodsDeps) {
  const held = makeHeld(d);
  const cache = makeCache(d.db, held);
  const whenBack = makeWhenBack(d);
  const grants = makeGrants(d, cache, held, whenBack);
  const busy = { count: 0 };
  const boot: Boot = makeBoot(d, cache, grants, whenBack, () => busy.count > 0);
  const getBoot = (): Boot => boot;
  const purchases: Purchases = makePurchases(d, cache, getBoot, () => asks, busy);
  const asks: Asks = makeAsks(d, cache, getBoot, () => purchases);
  return {
    deps: d, held, cache, boot, asks, purchases,
    inventory: makeInventory(d, cache, boot, grants), gifts: makeGifts(d, cache, getBoot, held, grants), wishes: makeWishes(d, cache, getBoot),
  };
}
export type Goods = ReturnType<typeof createGoods>;
