// The Adventure on the app's home screen (spec 4.10). Nothing at all without a Tender, and then the kits stay unloaded too.
import { Suspense, lazy } from 'react';
import { useDoc, useMe } from '@/core/sdk';
import { Skeleton } from '@/core/ui';

const Body = lazy(() => import('./WidgetBody'));

export default function Widget() {
  const campaign = useDoc('rpg-save.campaign', 'main');
  const hero = useDoc('rpg-save.heroes', useMe().id);
  if (!campaign.data || !hero.data) return null;
  return <Suspense fallback={<Skeleton variant="text" lines={3} />}><Body /></Suspense>;
}
