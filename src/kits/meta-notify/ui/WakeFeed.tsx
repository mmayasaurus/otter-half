// The Wake on home: today and yesterday, cut short, with a way to the rest (spec 3.4, 4.12).
import { ChevronRight } from 'lucide-react';
import { NOTIFY_CONFIG } from '../config';
import { useFeedWindow } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import { StillWaterArt } from './art';
import { ErrorCatch } from './ErrorCatch';
import { FeedDayList } from './FeedDayList';
import { RowSkeletons, useBriefly } from './parts';

export interface WakeFeedProps {
  /** Default 2: today and yesterday. */
  days?: number;
  /** Rows at most. Default 8. */
  limit?: number;
}

function Feed({ days = NOTIFY_CONFIG.feed.homeDays, limit = NOTIFY_CONFIG.feed.homeLimit }: WakeFeedProps) {
  const { platform } = useKit();
  const view = useFeedWindow(days, limit);
  const brief = useBriefly(view.loading);
  if (brief) return <RowSkeletons />;
  return (
    <div className="flex flex-col gap-4" data-testid="wake-feed">
      {view.days.length === 0 ? (
        <div className="flex items-center gap-4 rounded-card bg-surface-2 p-4">
          <StillWaterArt size={64} className="shrink-0" />
          <p className="text-ink-2">{t('wake.empty')}</p>
        </div>
      ) : view.days.map((d) => <FeedDayList key={d.day} day={d} level={3} />)}
      <div>
        {view.hidden > 0 && <p className="text-sm text-ink-3">{t('wake.more', { n: view.hidden })}</p>}
        <button type="button" onClick={() => platform.go('/wake')} className="inline-flex min-h-11 items-center gap-1 font-bold text-primary">
          {t('wake.whole')}<ChevronRight aria-hidden="true" size={18} />
        </button>
      </div>
    </div>
  );
}

export function WakeFeed(p: WakeFeedProps) {
  return <ErrorCatch title={t('wake.error.title')}><Feed {...p} /></ErrorCatch>;
}
