// Canvas Kit — the one setting the kit owns: which hand draws.
import { useCallback } from 'react';
import { usePref } from '@/core/prefs';
import { useSession } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { SegmentedControl } from '@/core/ui';
import { COPY } from './constants';
import type { Hand } from './types';

const KEY = 'party-canvas-kit.hand';

/** The member's drawing hand, synced across their devices. Without a session it is remembered on the device. */
export function useDrawHand(): [Hand, (h: Hand) => void] {
  const signedIn = useSession().me !== null;
  const [synced, setSynced] = useMySetting<Hand>(KEY, 'right');
  const [local, setLocal] = usePref<Hand>(KEY, 'right');
  const value = signedIn ? synced : local;
  const set = useCallback(
    (h: Hand) => {
      if (signedIn) void setSynced(h);
      else setLocal(h);
    },
    [signedIn, setSynced, setLocal],
  );
  return [value === 'left' ? 'left' : 'right', set];
}

/** One row, "Drawing hand": Right / Left. Drop it into any settings sheet. */
export function DrawSettings() {
  const [hand, setHand] = useDrawHand();
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className="font-bold text-ink" aria-hidden="true">{COPY.handTitle}</span>
      <SegmentedControl<Hand>
        label={COPY.handTitle}
        block={false}
        value={hand}
        onChange={setHand}
        options={[{ value: 'right', label: COPY.handRight }, { value: 'left', label: COPY.handLeft }]}
      />
    </div>
  );
}
