// Dev builds only: a handle for the two-phone scripts, to grow an otter, log care and look at what was really stored.
// App.tsx guards the call with import.meta.env.DEV, so production builds drop it.
import { useEffect } from 'react';
import { db } from '@/core/sdk';
import { useActivity, useInbox, useWallet } from '@/core/services';
import { logCare } from '@/kits/pet-cove-kit';
import type { CareKind } from '@/kits/pet-cove-kit';
import { useInventory } from '@/kits/pet-goods-kit';
import { setGrowth } from '@/kits/pet-otter-kit';
import { voyageColl } from '../logic/boarding';
import { FEATURE } from '../logic/config';
import type { VoyageDoc } from '../types';
import { DOCK, DOCK_ID, useOtters } from './store';

export function DevHandle(): null {
  const wallet = useWallet();
  const { mine } = useOtters();
  const items = useInventory({});
  const inbox = useInbox().items;
  const feed = useActivity().items;
  useEffect(() => {
    const host = window as unknown as { __voyages?: unknown };
    host.__voyages = {
      wallet, otter: mine, items,
      notices: inbox.filter((i) => i.feature === FEATURE).map((i) => i.title),
      posts: feed.filter((i) => i.feature === FEATURE).map((i) => i.text),
      dock: () => db.get(DOCK, DOCK_ID)?.data,
      voyage: (id: string) => db.get<VoyageDoc>(voyageColl(id), id)?.data,
      grow: (days: number) => mine && setGrowth(mine.memberId, days),
      care: (kind: CareKind) => logCare({ kind, source: FEATURE, share: 'me' }),
    };
    return () => { delete host.__voyages; };
  }, [wallet, mine, items, inbox, feed]);
  return null;
}
