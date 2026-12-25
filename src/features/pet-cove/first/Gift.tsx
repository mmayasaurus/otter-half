// Step 3b, founder only and optional: leave a keepsake by the kelp for the day the other one arrives.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { OfflineError, useSpace } from '@/core/sdk';
import { Button, EmptyState, Stack, TextArea, toast } from '@/core/ui';
import { ItemCard } from '@/kits/pet-goods-kit';
import { candidates, leaveParcel } from '../paddle';
import { useCove } from '../state';
import { S } from '../strings';
import { NOTE_MAX } from '../types';
import { canLeaveWelcome } from './firstRun';

export function GiftStep(): ReactNode {
  const nav = useNav();
  const space = useSpace();
  const { me, cove, my, patchMe } = useCove();
  const [items] = useState(() => candidates(space.id));
  const [picked, setPicked] = useState(cove?.welcome?.itemId ?? '');
  const [note, setNote] = useState(cove?.welcome?.note ?? '');
  const [busy, setBusy] = useState(false);
  const home = (): void => nav.go('/', { replace: true });

  if (cove && !canLeaveWelcome(cove, me.id)) {
    return <EmptyState icon="🎁" title={S.giftTaken} action={<Button onClick={home}>{S.lovely}</Button>} />;
  }
  const leave = async (): Promise<void> => {
    setBusy(true);
    try {
      const left = await leaveParcel(me.id, picked, note);
      if (left) {
        sfx.play('success');
        haptics.success();
      }
      toast(left ? S.giftLeft : cove ? S.giftTaken : S.giftNeedsSignal);
      if (left || cove) home();
    } catch (error) {
      if (!(error instanceof OfflineError)) console.warn('[pet-cove] the keepsake was not left', error);
      toast(error instanceof OfflineError ? S.giftNeedsSignal : S.kitError);
    } finally {
      setBusy(false);
    }
  };
  const neighbours = (): void => {
    patchMe({ dismissed: { ...my?.dismissed, giftPrompt: true } });
    home();
  };
  return (
    <Stack gap={5} className="px-4 pt-3 pb-10">
      <h2 className="m-0 text-center text-2xl leading-snug">{S.giftLead}</h2>
      <div role="group" aria-label={S.cardGiftCta} className="grid grid-cols-3 gap-2">
        {items.map((id) => (
          <div key={id} data-keepsake={id} data-picked={picked === id} className="rounded-card data-[picked=true]:ring-3 data-[picked=true]:ring-tone">
            <ItemCard itemId={id} className="h-full" owned={picked === id ? '✓' : false} onPress={() => { haptics.light(); setPicked(id); }} />
          </div>
        ))}
      </div>
      <TextArea label={S.giftNote} value={note} onChange={setNote} minRows={2} maxRows={5} maxLength={NOTE_MAX} showCount />
      <Stack gap={2}>
        <Button block size="lg" loading={busy} disabled={!picked} onClick={() => void leave()}>{S.giftLeave}</Button>
        <Button block variant="ghost" disabled={busy} onClick={neighbours}>{S.giftNeighbours}</Button>
      </Stack>
    </Stack>
  );
}
