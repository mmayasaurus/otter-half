// Hearts with the three-wish limit: a fourth opens the swap sheet (spec 4.5).
import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { toast } from '@/core/ui';
import { toggleWish } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { SwapWishSheet } from '../components/SwapWishSheet';
import { COPY } from '../content/copy';

export function useHearts(myWishes: readonly ItemId[]): { toggle(itemId: ItemId): void; sheet: ReactNode } {
  const [wanted, setWanted] = useState<ItemId | null>(null);
  const failed = useCallback((error: unknown) => {
    console.warn('[pet-market] a heart did not stick', error);
    toast(COPY.heartFailed, { tone: 'warn' });
  }, []);
  const toggle = useCallback((itemId: ItemId) => {
    toggleWish(itemId).then((r) => {
      if (r.full) { setWanted(itemId); return; }
      if (r.wished) { sfx.play('pop', { pitch: 1.2 }); haptics.light(); } else sfx.play('tap');
    }).catch(failed);
  }, [failed]);
  const swap = useCallback((old: ItemId) => {
    const next = wanted;
    setWanted(null);
    if (!next) return;
    toggleWish(old).then(() => toggleWish(next)).then(() => { sfx.play('pop', { pitch: 1.2 }); haptics.light(); }).catch(failed);
  }, [wanted, failed]);
  return { toggle, sheet: <SwapWishSheet open={wanted !== null} wishes={myWishes} onSwap={swap} onClose={() => setWanted(null)} /> };
}
