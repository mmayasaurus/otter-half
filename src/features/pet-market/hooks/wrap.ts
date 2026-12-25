// Buying a gift and sending it off: two kit calls with a private note in between, so a closed app loses nothing
// and nobody gets two parcels (spec 4.8).
import { useEffect, useState } from 'react';
import { now } from '@/core/sdk';
import { day, settings, useMySetting } from '@/core/services';
import { GoodsError, giftsLeftToday, purchase, sendGift, useGoodsReady, useStash, useWishes } from '@/kits/pet-goods-kit';
import type { BuyFail, ItemId } from '@/kits/pet-goods-kit';
import { fingerprint } from '../logic/availability';
import { nextPendingStep, pruneMarks } from '../logic/gift';
import type { DeliverChoice, PendingWrap, WrappedMarks } from '../logic/types';
import { MARKET_CTX } from './useMarket';

export const PENDING = 'pet-market.pendingWrap';
export const WRAPPED = 'pet-market.wrapped';
export const PEEK = 'pet-market.wishPeek';

export interface WrapInput {
  itemId: ItemId; variant?: string; note?: string; wrap: ItemId; deliver: DeliverChoice;
  partnerId: string;
  /** the partner's live wishes as I see them */
  partnerWishes: ItemId[];
}
export type WrapOutcome = 'sent' | 'undone' | 'ribbon' | 'error' | BuyFail;

/** A parcel is being made on this phone right now; recovery keeps its paws off. */
let busy = false;

const store = (record: PendingWrap | null): Promise<void> => settings.setMine(PENDING, record);

async function finish(record: PendingWrap): Promise<void> {
  const today = day.today();
  const marks = pruneMarks(settings.getMine<WrappedMarks>(WRAPPED, {}), today);
  await settings.setMine(WRAPPED, { ...marks, [record.itemId]: { day: today, wish: record.wish === true } });
  await store(null);
}

async function send(record: PendingWrap, ownedId: string, deliver: DeliverChoice, partnerId: string): Promise<'sent' | 'undone'> {
  try {
    await sendGift({
      to: partnerId, ownedIds: [ownedId], deliver, ...(record.note ? { note: record.note } : {}), ...(record.wrap ? { wrap: record.wrap } : {}),
    }, MARKET_CTX);
  } catch (error) {
    // the thing is paid for and safe in the stash; the wishes page offers it from there
    if (!(error instanceof GoodsError)) console.warn('[pet-market] a parcel did not go out', error);
    await store(null);
    return 'undone';
  }
  await finish(record);
  return 'sent';
}

export async function wrapGift(input: WrapInput): Promise<WrapOutcome> {
  if (busy) return 'error';
  if (giftsLeftToday() <= 0) return 'ribbon';
  busy = true;
  try {
    const { partnerId, partnerWishes, ...rest } = input;
    const wish = partnerWishes.includes(input.itemId);
    const record: PendingWrap = { ...rest, wish, startedAt: now() };
    await store(record);
    const bought = await purchase(input.itemId, { for: 'gift', ...(input.variant ? { variant: input.variant } : {}), ...MARKET_CTX });
    const ownedId = bought.ok ? bought.owned[0]?.id : undefined;
    if (!bought.ok || !ownedId) {
      await store(null);
      return bought.ok ? 'error' : bought.reason;
    }
    const paid: PendingWrap = { ...record, ownedId };
    await store(paid);
    const outcome = await send(paid, ownedId, input.deliver, partnerId);
    // my own parcel changes how their list looks to me; that is no news worth a dot
    if (outcome === 'sent' && wish && settings.getMine(PEEK, '') === fingerprint(partnerWishes)) {
      await settings.setMine(PEEK, fingerprint(partnerWishes.filter((id) => id !== input.itemId)));
    }
    return outcome;
  } catch (error) {
    console.warn('[pet-market] a gift purchase did not go through', error);
    await store(null);
    return 'error';
  } finally {
    busy = false;
  }
}

/** Runs once at the app root: brings a gift that was interrupted by a closed app to a good end. */
export function useWrapRecovery(partnerId: string | null, onUndone: () => void): void {
  const ready = useGoodsReady();
  const stash = useStash();
  const [record] = useMySetting<PendingWrap | null>(PENDING, null);
  const [tick, setTick] = useState(0);
  // keeps the wish collection warm, so that sending can mark the wish as granted
  useWishes(partnerId ?? '');
  useEffect(() => {
    if (!ready || !record || !partnerId || busy) return;
    const next = nextPendingStep(record, stash, now());
    if (next.step === 'wait') {
      const timer = setTimeout(() => setTick((t) => t + 1), next.ms + 50);
      return () => clearTimeout(timer);
    }
    if (next.step === 'none') return;
    busy = true;
    const work = next.step === 'send' ? send(record, next.ownedId, next.deliver, partnerId) : next.step === 'finish' ? finish(record) : store(null);
    work
      .then((outcome) => { if (outcome === 'undone') onUndone(); })
      .catch((error: unknown) => console.warn('[pet-market] picking up a parcel did not work', error))
      .finally(() => { busy = false; });
  }, [ready, record, stash, partnerId, tick, onUndone]);
}
