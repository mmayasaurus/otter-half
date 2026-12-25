// The whole Wake, by day, fourteen days at a time, with a real end (spec 3.4, 4.12).
import { useEffect } from 'react';
import { Button, EmptyState, Screen } from '@/core/ui';
import { NOTIFY_CONFIG } from '../config';
import { dayDiff, dayKeyAt } from '../logic/time';
import { useFeedDays } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import { StillWaterArt } from './art';
import { ErrorCatch } from './ErrorCatch';
import { FeedDayList } from './FeedDayList';
import { EndCap, OfflineChip, RowSkeletons, useAddressParam, useBriefly } from './parts';

function Days() {
  const { platform } = useKit();
  const { days, hasEarlier, loadEarlier, loading } = useFeedDays();
  const brief = useBriefly(loading);
  const target = useAddressParam('at');

  // A link to an older moment: page back until it shows, ninety days at most.
  const found = target !== null && days.some((d) => d.items.some((i) => i.id === target));
  const oldest = days.at(-1)?.day;
  useEffect(() => {
    if (target === null || found || loading || !hasEarlier || oldest === undefined) return;
    if (dayDiff(oldest, dayKeyAt(platform.now(), platform.tz())) < NOTIFY_CONFIG.feed.deepLinkLookbackDays) loadEarlier();
  }, [target, found, loading, hasEarlier, oldest, loadEarlier, platform]);

  if (brief) return <RowSkeletons />;
  if (days.length === 0 && !hasEarlier) return <EmptyState icon={<span className="grid"><StillWaterArt size={84} /></span>} title={t('wake.empty')} />;
  return (
    <div className="flex flex-col gap-6">
      {days.map((d) => <FeedDayList key={d.day} day={d} target={target} />)}
      {hasEarlier ? (
        <div className="flex flex-col items-center gap-2 pb-4">
          <Button variant="secondary" onClick={loadEarlier}>{t('wake.earlier')}</Button>
          <p className="px-6 text-center text-sm text-ink-3">{t('wake.settle')}</p>
        </div>
      ) : <EndCap>{t('wake.begin')}</EndCap>}
    </div>
  );
}

export function WakeScreen() {
  return (
    <Screen title={t('wake.title')} tone="cove">
      <div className="flex flex-col gap-5">
        <OfflineChip />
        <ErrorCatch title={t('wake.error.title')}><Days /></ErrorCatch>
      </div>
    </Screen>
  );
}
