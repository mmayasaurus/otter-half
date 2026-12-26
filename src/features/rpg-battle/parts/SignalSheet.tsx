import type { JSX } from 'react';
import { Button, Sheet } from '@/core/ui';
import type { Signal } from '@/kits/rpg-engine';
import { SIGNAL_INFO, SignalPicker } from '@/kits/rpg-ui';
import { say, T } from '../strings';

export function SignalSheet({ open, onClose, signals, max, partnerName, onToggle }: {
  open: boolean; onClose(): void; signals: readonly Signal[]; max: number; partnerName: string; onToggle(s: Signal | null): void;
}): JSX.Element {
  return (
    <Sheet open={open} onClose={onClose} tone="adventure" title={say(T.signalTitle)} description={say(T.signalWhy, { partner: partnerName })} footer={<Button block onClick={onClose}>{say(T.done)}</Button>}>
      <div className="flex flex-col gap-3 pb-3">
        {max > 1 && <p className="text-sm leading-snug">{say(T.signalMore, { n: max })}{signals.length > 0 && ` ${signals.map((s) => SIGNAL_INFO[s].label).join(', ')}`}</p>}
        <SignalPicker {...(signals.at(-1) && { value: signals.at(-1)! })} onPick={onToggle} onClear={() => onToggle(null)} />
      </div>
    </Sheet>
  );
}
