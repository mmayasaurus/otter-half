import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { PillarPage } from '../PillarPage';
import { isPillar } from '../shelves';
import HubScreen from './HubScreen';

/** '/play' and '/hub/play' are the same page. Anything else is the whole Compass. */
export default function PillarRoute(): ReactElement {
  const pillar = useNav().full.split('/').filter(Boolean).pop();
  return isPillar(pillar) ? <PillarPage key={pillar} pillar={pillar} /> : <HubScreen />;
}
