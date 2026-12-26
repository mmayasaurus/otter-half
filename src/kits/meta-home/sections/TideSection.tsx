import { memo } from 'react';
import { Skeleton } from '@/core/ui';
import { t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';

export const TideSection = memo(function TideSection() {
  const model = useHomeModel();
  if (!model) return null;
  if (!model.ready) return <div aria-hidden="true"><Skeleton height={96} /></div>;
  if (model.firstDay) return null;
  const { TideChart, TogetherDays } = port().ui;
  const paired = model.partner !== null;
  return (
    <section aria-labelledby="mh-tide" className="relative rounded-card border border-line bg-surface p-4 shadow-card">
      <h2 id="mh-tide" className="mb-2 font-display text-[1.1rem] font-semibold text-ink">{t(paired ? 'title.tide' : 'tide.solo')}</h2>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-[190px] flex-1"><TideChart compact /></div>
        {paired && <div className="shrink-0"><TogetherDays size="sm" /></div>}
      </div>
      <button type="button" aria-label={t('tide.open')} onClick={() => model.open('tide')} className="absolute inset-0 rounded-card" />
    </section>
  );
});
