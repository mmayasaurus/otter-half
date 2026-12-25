// The plain functions of the public API, bound to the app's own store.
import { stallCutoff } from '../logic/stall';
import { groupByItem } from '../logic/visibility';
import { goods } from './live';

const { boot, inventory, purchases, asks, gifts, wishes } = goods;

export const goodsReady = boot.ready;
export const ensureStarterKit = boot.ensureStarterKit;
export const { grantItem, pickUnowned, getOwned, owns, setMeta, markInUse } = inventory;
export const purchase = purchases.purchase;
export const { answerAsk, withdrawAsk } = asks;
export const { sendGift, unstash, giftsLeftToday, openGift, thankGift } = gifts;
export const { toggleWish } = wishes;
export { groupByItem, stallCutoff };
