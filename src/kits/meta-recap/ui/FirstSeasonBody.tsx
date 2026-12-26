// First Season Together: the page the Logbook keeps, with the Pearls it brought shown once.
import { useEffect, useState } from 'react';
import { celebrate } from '@/core/fx';
import { go } from '@/core/nav';
import { Button } from '@/core/ui';
import type { FirstSeasonDoc } from '../types';
import { FIRST_SEASON_ID, RECAP_CONFIG } from '../config';
import { useStore } from '../hooks';
import type { MilestoneKey, Receipt } from '../port';
import { text } from '../strings';
import { useParts } from './parts';

/** Reward chips for a gift to the Raft, the first time I open its card. null once I have seen them. */
export function useFirstOpenReceipt(markKey: string, rewardKey: MilestoneKey, ready: boolean): Receipt | null {
  const { store } = useStore();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  useEffect(() => {
    if (!ready || store.chipsSeen(markKey)) return;
    const paid = store.preview(rewardKey);
    setReceipt({ grantId: markKey, ...paid, duplicate: false, resting: false });
    void store.markChips(markKey);
  }, [store, markKey, rewardKey, ready]);
  return receipt;
}

export function FirstSeasonBody({ doc }: { doc: FirstSeasonDoc }) {
  const { store } = useStore();
  const { KeepsakeCardView, RewardChips } = useParts();
  const receipt = useFirstOpenReceipt(FIRST_SEASON_ID, RECAP_CONFIG.firstSeason.rewardKey, doc.effects === true);
  useEffect(() => {
    if (receipt) celebrate('pearls', { count: 24, sound: 'pearl' });
  }, [receipt]);
  return (
    <div className="flex flex-col items-center gap-5">
      <KeepsakeCardView card={doc.card} size="full" />
      {receipt && <RewardChips receipt={receipt} anchor="inline" />}
      <Button block variant="ghost" size="lg" icon="📖" onClick={() => go(store.openPage(doc.cardId))}>{text('report.kept')}</Button>
    </div>
  );
}
