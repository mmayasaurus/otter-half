import { Heart } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useSession } from '@/core/sdk';
import { IconButton, Sheet, Stack, toast } from '@/core/ui';
import { getItem, itemName } from '../catalog';
import { useSwappableWishes, useWishes } from '../store/hooks';
import { goods } from '../store/live';
import { S } from '../strings';
import type { ItemId, WishButtonProps } from '../types';
import { ItemCard } from './ItemCard';

export function WishButton({ itemId, size = 22, className }: WishButtonProps): ReactNode {
  const { me } = useSession();
  const mine = useWishes(me?.id ?? '');
  const swappable = useSwappableWishes();
  const [swapping, setSwapping] = useState(false);
  const [busy, setBusy] = useState(false);
  const def = getItem(itemId);
  if (!def?.price) return null; // only things that can be bought can be wished for
  const wished = mine.includes(itemId);
  const name = itemName(itemId);

  async function toggle(swapOut?: ItemId): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      if (swapOut) await goods.wishes.toggleWish(swapOut);
      const r = await goods.wishes.toggleWish(itemId);
      if (r.full) { setSwapping(true); return; }
      setSwapping(false);
      if (r.wished) { sfx.play('pop'); haptics.light(); }
    } catch (error) {
      goods.deps.report('wish', error);
      toast(S.wishFailed, { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <IconButton label={wished ? S.wishRemove(name) : S.wishAdd(name)} aria-pressed={wished} disabled={!me}
        onClick={() => { void toggle(); }} className={className}>
        <Heart size={size} className={wished ? 'text-accent' : 'text-ink-2'} fill={wished ? 'currentColor' : 'none'} aria-hidden="true" />
      </IconButton>
      <Sheet open={swapping} onClose={() => setSwapping(false)} title={S.wishFull}>
        <Stack gap={2}>
          {swappable.map((id) => <ItemCard key={id} itemId={id} layout="row" onPress={() => { void toggle(id); }} />)}
        </Stack>
      </Sheet>
    </>
  );
}
