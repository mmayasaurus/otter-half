// Holdfast Garden: routes, presence, and the one garden every screen reads.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useCovePresence } from '@/kits/pet-cove-kit';
import { GardenContext, useGardenData } from './logic/useGarden';
import { Editor } from './screens/Editor';
import { GardenScreen } from './screens/Garden';
import { Plant } from './screens/Plant';
import { StalkDetail } from './screens/StalkDetail';
import { useQuery } from './ui/useQuery';

export default function App(): ReactNode {
  useCovePresence();
  const garden = useGardenData();
  return <GardenContext.Provider value={garden}><Routes /></GardenContext.Provider>;
}

function Routes(): ReactNode {
  const nav = useNav();
  const query = useQuery();
  const item = nav.path === '/' ? query.get('item') : null;
  useEffect(() => {
    if (item) nav.go(`/stalk/${encodeURIComponent(item)}`, { replace: true });
  }, [item, nav]);
  if (item) return null;

  const edit = nav.match('/stalk/:itemId/edit');
  if (edit) return <Editor key={edit.itemId} itemId={edit.itemId} />;
  const stalk = nav.match('/stalk/:itemId');
  if (stalk) return <StalkDetail key={stalk.itemId} itemId={stalk.itemId} />;
  if (nav.match('/plant/new')) return <Editor key="new" />;
  if (nav.match('/plant')) return <Plant />;
  return <GardenScreen />;
}
