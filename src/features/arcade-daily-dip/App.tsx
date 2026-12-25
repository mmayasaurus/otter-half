import { Suspense, lazy } from 'react';
import { useNav } from '@/core/nav';
import './dip.css';
import { HubScreen } from './screens/HubScreen';
import { RevealScreen } from './screens/RevealScreen';
import { ShorelineScreen } from './screens/ShorelineScreen';

const DevHarness = import.meta.env.DEV
  ? lazy(() => import('./screens/DevHarness').then((m) => ({ default: m.DevHarness })))
  : null;

export default function App() {
  const nav = useNav();
  const reveal = nav.match('/reveal/:raftDay');
  if (reveal) return <RevealScreen key={reveal.raftDay} raftDay={reveal.raftDay ?? ''} />;
  if (nav.match('/shoreline')) return <ShorelineScreen />;
  if (DevHarness && nav.match('/dev')) return <Suspense fallback={null}><DevHarness /></Suspense>;
  // '/', '/challenges', '/tug', '/records' and '/games' are the hub; it scrolls itself to the section in the path.
  return <HubScreen />;
}
