// The closed tin on its day. One button; the dial runs down and the lid comes off.
import { useState, type ReactElement, type ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Screen, toast } from '@/core/ui';
import { sealErrorMessage } from '@/kits/us-seal-kit';
import { TinArt } from './TinArt';

export function LiftLid({ title, line, days, badge, actions, onLift }: { title: string; line: string; days: number; badge?: string; actions?: ReactNode; onLift(): Promise<void> }): ReactElement {
  const still = useReducedMotion();
  const [open, setOpen] = useState(false);
  const lift = async (): Promise<void> => {
    if (open) return;
    setOpen(true);
    sfx.play('slide');
    haptics.medium();
    await new Promise((r) => setTimeout(r, still ? 200 : 950));
    sfx.play('success');
    try {
      await onLift();
    } catch (err) {
      setOpen(false);
      toast(sealErrorMessage(err), { tone: 'warn' });
    }
  };
  return (
    <Screen title={title} actions={actions} footer={<Button block size="lg" disabled={open} onClick={() => void lift()}>Lift the lid</Button>}>
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center" data-still={still ? '' : undefined}>
        <TinArt size={230} days={days} badge={badge} open={open} />
        <p className="font-display text-2xl text-balance">{line}</p>
      </div>
    </Screen>
  );
}
