// One line on the home screen: today's milestone or date, or how long it has been.
import { useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Card } from '@/core/ui';
import { milestones, useKeyDates, useUs } from '@/kits/us-common-kit';
import { COPY } from './content/copy';
import { widgetLine } from './widgetLine';

export default function Widget(): ReactElement {
  const { profile, today } = useUs();
  const nav = useNav();
  const dates = useKeyDates();
  const since = profile.togetherSince;
  const line = useMemo(() => widgetLine(since, today, dates, since ? milestones(since, today, today)[0] : undefined), [since, today, dates]);
  return (
    <Card tone="together" onClick={() => nav.open('us-almanac')} className="flex w-full items-center gap-3 text-left">
      <span aria-hidden="true" className="text-3xl leading-none">{line?.emoji ?? '🦦'}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-semibold leading-snug text-ink">{line?.text ?? COPY.counter.emptyTitle}</span>
        {line?.sub ? <span className="block text-sm text-ink-2">{line.sub}</span> : null}
      </span>
    </Card>
  );
}
