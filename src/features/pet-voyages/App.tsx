import { Suspense, lazy, useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useCovePresence } from '@/kits/pet-cove-kit';
import { useVoyageUpkeep } from './data/upkeep';
import { Log } from './screens/Log';
import { Lookout } from './screens/Lookout';
import { Plan } from './screens/Plan';
import { VoyageScreen } from './screens/Voyage';

const DevHandle = import.meta.env.DEV ? lazy(async () => ({ default: (await import('./data/devtools')).DevHandle })) : null;
const WidgetPreview = import.meta.env.DEV ? lazy(async () => ({ default: (await import('./data/WidgetPreview')).WidgetPreview })) : null;

export default function App(): ReactNode {
  useCovePresence();
  useVoyageUpkeep();
  return <>{DevHandle && <Suspense fallback={null}><DevHandle /></Suspense>}<Routes /></>;
}

function Routes(): ReactNode {
  const nav = useNav();
  const plan = nav.match('/plan/:destinationId');
  if (plan) return <Plan key={plan.destinationId} destinationId={plan.destinationId ?? ''} />;
  const voyage = nav.match('/v/:voyageId');
  if (voyage) return <VoyageScreen id={voyage.voyageId ?? ''} />;
  if (WidgetPreview && nav.match('/dev-widget')) return <Suspense fallback={null}><WidgetPreview /></Suspense>;
  if (nav.match('/log')) return <Log />;
  return nav.match('/') ? <Lookout /> : <Redirect />;
}

function Redirect(): ReactNode {
  const nav = useNav();
  useEffect(() => { nav.go('/', { replace: true }); }, [nav]);
  return null;
}
