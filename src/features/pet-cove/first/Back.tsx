// Home from the First Paddle (spec 3.12): three beats of story, the find, and what makes the Cove go round.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { OfflineError } from '@/core/sdk';
import { Button, Card, CurrencyIcon, EmptyState, Sheet, Stack, toast } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { ItemCard } from '@/kits/pet-goods-kit';
import { Otter, pronounFill } from '@/kits/pet-otter-kit';
import { storyBeats } from '../content';
import { findPhrase, keepFind } from '../paddle';
import { paddlePhase } from '../quick';
import { useCove } from '../state';
import { S } from '../strings';
import type { Paddle } from '../types';

export function BackSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  return <Sheet open={open} onClose={onClose} tone="cove" size="full" label={S.cardBack}><BackBody onClose={onClose} /></Sheet>;
}

function BackBody({ onClose }: { onClose(): void }): ReactNode {
  const { me, firstRun, clock, myOtter, myName, has } = useCove();
  const warmth = useWarmth();
  // Held from the moment the sheet opened: keeping the find marks the paddle as done.
  const [paddle] = useState<Paddle | null>(() => (paddlePhase(firstRun, clock.at) === 'back' ? firstRun.paddle ?? null : null));
  const [busy, setBusy] = useState(false);
  const [atSea, setAtSea] = useState(false);
  if (!paddle) return <EmptyState icon="🌊" title={S.backNothing} action={<Button onClick={onClose}>{S.lovely}</Button>} />;

  const beats = storyBeats(paddle.storyId, findPhrase(paddle.findItemId))
    .map((b) => (myOtter ? pronounFill(b, { name: myName, pronouns: myOtter.pronouns }) : b));
  const keep = async (): Promise<void> => {
    setBusy(true);
    setAtSea(false);
    try {
      await keepFind(me.id);
      sfx.play('success');
      haptics.success();
      onClose();
    } catch (error) {
      if (error instanceof OfflineError) setAtSea(true);
      else {
        console.warn('[pet-cove] the find was not kept', error);
        toast(S.kitError);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack gap={5} data-sheet="back">
      <div className="flex flex-col items-center text-center">
        <Otter memberId={me.id} pose="carry" face="proud" size={150} label="" />
        <h2 className="m-0 text-2xl">{S.cardBack}</h2>
      </div>
      <Stack gap={2}>{beats.map((b) => <p key={b} className="m-0 text-ink">{b}</p>)}</Stack>
      {paddle.findItemId === 'shells'
        ? (
          <Card tone="shell" className="flex items-center gap-3">
            <CurrencyIcon kind="shells" size={40} />
            <div className="min-w-0"><p className="m-0 font-display text-lg text-ink">{S.shellsFindTitle}</p><p className="m-0 text-sm text-ink-2">{S.shellsFindBody}</p></div>
          </Card>
        )
        : <div className="mx-auto w-full max-w-52"><ItemCard itemId={paddle.findItemId} /></div>}
      <Card variant="flat" className="bg-surface-2 text-sm text-ink-2">
        <p className="m-0">{S.backTeach(myName)}</p>
        {has('pet-voyages') && <p className="m-0 mt-1">{S.backPaddle(Math.floor(warmth.now))}</p>}
      </Card>
      <Button block size="lg" loading={busy} onClick={() => void keep()}>{S.keep}</Button>
      {atSea && <p role="status" className="m-0 text-center text-sm text-ink-2">{S.keepOffline}</p>}
    </Stack>
  );
}
