// Low Tide on the Forage screen: the list is asleep, and there are three quiet things to do about it.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Stack, confirmDialog, toast } from '@/core/ui';
import { setLowTide, squeeze, useCareToast } from '@/kits/pet-cove-kit';
import type { CareEntry } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { NOT_SAVED } from '../actions';
import { LOW_TIDE_LINES, pick } from '../content/copy';

export interface LowTidePanelProps { memberId: string; today: string; entriesToday: readonly CareEntry[]; onPeek(): void }

/** A squeeze is the kit's own "rest" entry; there is at most one a day. */
export const squeezedToday = (entries: readonly CareEntry[]): boolean => entries.some((e) => e.kind === 'rest' && e.source === 'pet-cove-kit');

export function LowTidePanel({ memberId, today, entriesToday, onPeek }: LowTidePanelProps): ReactNode {
  const { toastNode, show } = useCareToast();
  const [busy, setBusy] = useState(false);
  const squeezed = squeezedToday(entriesToday);

  const act = async (what: () => Promise<void>): Promise<void> => {
    setBusy(true);
    try {
      await what();
    } catch (error) {
      console.warn('[pet-goals] a Low Tide action was not saved', error);
      toast(NOT_SAVED);
    } finally {
      setBusy(false);
    }
  };
  const end = async (): Promise<void> => {
    if (await confirmDialog({ title: "Tide's coming in?", body: 'Your goals float back up, exactly as you left them.', confirmLabel: 'Bring it in', cancelLabel: 'Stay a while' })) {
      await act(() => setLowTide({ on: false }));
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 pt-4 text-center">
      <span className="grid size-44 place-items-center rounded-full bg-cove-soft"><Otter memberId={memberId} pose="nap-blanket" size={150} animate /></span>
      <h2 className="mt-2 text-2xl text-ink">Low Tide</h2>
      <p className="max-w-xs text-ink-2">{pick(LOW_TIDE_LINES, today)}</p>
      <Stack gap={2} className="mt-4 w-full max-w-xs">
        {squeezed
          ? <p className="py-2 font-bold text-ink" role="status">Squeezed. That's plenty.</p>
          : <Button block icon="🫶" disabled={busy} onClick={() => void act(async () => show(await squeeze()))}>Just a squeeze</Button>}
        <Button block variant="secondary" onClick={onPeek}>Peek at my list</Button>
        <Button block variant="ghost" disabled={busy} onClick={() => void end()}>Tide's coming in</Button>
      </Stack>
      {toastNode}
    </div>
  );
}
