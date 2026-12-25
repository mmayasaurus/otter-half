// Installs the live engine. Every entry the app can reach (index.ts and the shell's blocks) imports this file.
import { useMemo } from 'react';
import { useSession } from '@/core/sdk';
import { useRaftDay } from '@/core/almanac';
import { KeepsakeCardView } from '@/core/keepsakes';
import { RewardChips } from '@/core/rewards';
import { installEngine } from './engine';
import { livePlatform } from './platform';
import { liveServices } from './sources';
import { createRecapStore } from './store';
import './defaults';

export const liveStore = createRecapStore(livePlatform, liveServices);
liveStore.start();

installEngine({
  store: liveStore,
  parts: { RewardChips, KeepsakeCardView },
  useOtters() {
    const { me, partner } = useSession();
    return useMemo(
      () => [me, partner].flatMap((m) => (m ? [{ id: m.id, name: m.name, look: m.otter }] : [])),
      [me, partner],
    );
  },
  useAnswersOpen: (n) => useRaftDay(n)?.state === 'revealed',
});
