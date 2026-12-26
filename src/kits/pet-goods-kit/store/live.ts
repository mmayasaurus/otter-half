// The app's own store: createGoods over the real data layer and services.
import { OfflineError, db, newId, now, session } from '@/core/sdk';
import { activity, day, notify, rewards, settings } from '@/core/services';
import { CATALOG } from '../catalog';
import { makeRng } from '../logic/random';
import type { PearlMode } from '../types';
import { showItemToast } from '../ui/ItemToast';
import type { GoodsDeps } from './deps';
import { hasSignal, onSignal } from './signal';
import { createGoods } from './store';

export const PEARL_SETTING = 'pet.pearlSpending';
export const asPearlMode = (v: unknown): PearlMode => (v === 'ask-first' ? 'ask-first' : 'open');

const report: GoodsDeps['report'] = (what, error) => console.warn(`[pet-goods-kit] ${what}:`, error);

/** localStorage can be blocked or full; then a purchase still works, only crash recovery is slower. */
function storageCall<T>(job: () => T, fallback: T): T {
  try {
    return job();
  } catch (error) {
    report('device storage', error);
    return fallback;
  }
}

const deps: GoodsDeps = {
  db,
  me: () => session.get().me,
  partner: () => session.get().partner,
  online: hasSignal,
  onOnline: onSignal,
  now,
  today: () => day.today(),
  dayKey: (ts) => day.key(ts),
  newId,
  makeRng,
  async wallet() {
    await db.load('core.wallet');
    return rewards.wallet();
  },
  spend: (amount, key) => rewards.spend({ feature: 'pet-goods-kit', reason: 'pet.goods.buy', key, ...amount }),
  async refund(key) {
    // rewards.refund answers from the cache, which may not know yet about a payment whose answer got lost
    if (!await db.refresh('core.spends')) throw new OfflineError('This needs a connection');
    return rewards.refund(key);
  },
  notifyPartner: (o) => notify.partner(o),
  clearNotice: (key) => notify.clear(key),
  postActivity: (p) => activity.post(p),
  async pearlMode() {
    try {
      await db.load('core.settings');
      return asPearlMode(settings.getSpace<string>(PEARL_SETTING, 'open'));
    } catch (error) {
      report('Pearl setting', error);
      return undefined;
    }
  },
  toast: showItemToast,
  storage: {
    get: (key) => storageCall(() => localStorage.getItem(key), null),
    set: (key, value) => storageCall(() => localStorage.setItem(key, value), undefined),
    remove: (key) => storageCall(() => localStorage.removeItem(key), undefined),
  },
  catalog: CATALOG,
  report,
};

export const goods = createGoods(deps);
