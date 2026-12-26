// A4 in the app: the editor with its open sheet kept in the address, so notices can link to one day.
import { type ReactElement, useRef } from 'react';
import { back, go } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';
import { DaysList } from '../components/YourDaysEditor';
import { useSnap } from '../hooks';
import { t } from '../strings';

export function DaysScreen({ sub }: { sub: string | null }): ReactElement {
  const { yourDays, ready } = useSnap();
  // A day I take off myself is gone a moment before its address is.
  const left = useRef<string | null>(null);
  if (sub && sub !== 'new' && sub !== left.current && ready && !yourDays.some((d) => d.id === sub)) {
    return (
      <Screen title={t('days.title')}>
        <EmptyState icon="🎏" title={t('days.unknown')} body={t('days.unknown.body')}
          action={<Button onClick={() => go('/almanac/days', { replace: true })}>{t('days.unknown.action')}</Button>} />
      </Screen>
    );
  }
  return (
    <Screen title={t('days.title')} tone="accent">
      <DaysList
        editing={sub}
        onEdit={(id) => {
          left.current = id ? null : sub;
          // opening pushed the sheet's address, so closing it is one step back: a replaced one would reopen on the next
          if (id) go(`/almanac/days/${id}`);
          else back();
        }}
      />
    </Screen>
  );
}
