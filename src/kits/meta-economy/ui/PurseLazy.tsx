// The purse screen without its weight: importing the kit's entry must not pull the whole screen into a feature.
import { Suspense, lazy, type ReactElement } from 'react';
import { Screen, Skeleton } from '@/core/ui';
import { t } from '../strings';

const Purse = lazy(() => import('./purse/PurseScreen'));

export function PurseScreen(): ReactElement {
  return (
    <Suspense fallback={<Screen title={t('purse.title')} tone="shell"><Skeleton variant="card" height={180} /></Screen>}>
      <Purse />
    </Suspense>
  );
}
