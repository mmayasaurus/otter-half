// Pockets and Chirps. Routes: / · /slip · /open/:key · /kept · /jar · /meanings · /settings (spec 3).
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useCovePresence } from '@/kits/pet-cove-kit';
import { PocketsProvider } from './context';
import { Home } from './screens/Home';
import { Jar } from './screens/Jar';
import { Kept } from './screens/Kept';
import { MeaningsScreen } from './screens/Meanings';
import { SettingsScreen } from './screens/Settings';
import { Slip } from './screens/Slip';
import './ui/pockets.css';

function Routes(): ReactNode {
  const nav = useNav();
  const openKey = nav.match('/open/:key')?.key ?? null;
  const known = openKey !== null || nav.path === '/';
  const side = nav.match('/slip') ? <Slip /> : nav.match('/kept') ? <Kept /> : nav.match('/jar') ? <Jar />
    : nav.match('/meanings') ? <MeaningsScreen /> : nav.match('/settings') ? <SettingsScreen /> : null;
  // "/open" on its own (the way back from a cold notification) and anything unknown lead home.
  const lost = !known && side === null;
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);
  return side ?? <Home openKey={openKey} />;
}

export default function App(): ReactNode {
  useCovePresence(); // "in the Cove", and nothing finer than that
  return <PocketsProvider><Routes /></PocketsProvider>;
}
