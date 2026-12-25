// A4 in the app: the editor with its open sheet kept in the address, so notices can link to one day.
import type { ReactElement } from 'react';
import { back, go } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { DaysList } from '../components/YourDaysEditor';
import { useSnap } from '../hooks';
import { t } from '../strings';

export function DaysScreen({ sub }: { sub: string | null }): ReactElement {
  const { yourDays, ready } = useSnap();
  if (sub && sub !== 'new' && ready && !yourDays.some((d) => d.id === sub)) {
    return (
      <Screen title={t('days.title')}>
        <EmptyState icon="🎏" title={t('days.unknown')} body={t('days.unknown.body')}
          action={<Button onClick={() => go('/almanac/days', { replace: true })}>{t('days.unknown.action')}</Button>} />
      </Screen>
    );
  }
  return (
    <Screen title={t('days.title')} tone="accent" back={() => (sub ? go('/almanac/days', { replace: true }) : back())}>
      <DaysList editing={sub} onEdit={(id) => (id ? go(`/almanac/days/${id}`) : go('/almanac/days', { replace: true }))} />
    </Screen>
  );
}
