// The Logbook as one component: loads its screens on first use.
import { Suspense, lazy } from 'react';
import { Spinner } from '@/core/ui';

const Logbook = lazy(() => import('./screens/Logbook'));

export function LogbookScreen() {
  return (
    <Suspense fallback={<div className="grid h-full place-items-center"><Spinner /></div>}>
      <Logbook />
    </Suspense>
  );
}
