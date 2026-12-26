// The wish list: three at most, no notifications (spec 4.8).
import type { Json } from '@/core/sdk';
import { COLL } from '../logic/docs';
import type { WishDoc } from '../logic/docs';
import { wishDocId } from '../logic/ids';
import { wishAction, wishesBy } from '../logic/wishRules';
import type { ItemId } from '../types';
import type { Boot } from './boot';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { GoodsError } from './errors';

export function makeWishes(d: GoodsDeps, cache: Cache, boot: () => Boot) {
  return {
    async toggleWish(itemId: ItemId): Promise<{ wished: boolean; full?: boolean }> {
      await boot().ready();
      const me = d.me()?.id;
      if (!me) return { wished: false };
      const def = Object.prototype.hasOwnProperty.call(d.catalog, itemId) ? d.catalog[itemId] : undefined;
      const id = wishDocId(me, itemId);
      switch (wishAction(wishesBy(cache.wishes(), me), itemId, def, cache.opened())) {
        case 'remove':
          await d.db.del(COLL.wishes, id);
          return { wished: false };
        case 'full':
          return { wished: false, full: true };
        case 'add': {
          const wish: WishDoc = { by: me, itemId, at: d.now() };
          await d.db.set(COLL.wishes, id, wish as unknown as Json);
          return { wished: true };
        }
        default:
          throw new GoodsError('unknown-item', `"${itemId}" is not something to wish for`);
      }
    },
  };
}
