// Raftwright's routes. Everything a screen needs is in the URL, so any of them survives a reload.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { FleetScreen } from './screens/FleetScreen';
import { Lobby } from './screens/Lobby';
import { PlayScreen } from './screens/PlayScreen';
import { SharedScreen } from './screens/SharedScreen';

export default function App() {
  const nav = useNav();
  const variant = nav.match('/play/:variant')?.variant;
  const known = nav.path === '/' || nav.path === '/shared' || nav.path === '/fleet' || variant === 'endless' || variant === 'deck20';
  useEffect(() => {
    if (!known) nav.go('/', { replace: true });
  }, [known, nav]);
  if (variant === 'endless' || variant === 'deck20') return <PlayScreen key={variant} variant={variant} />;
  if (nav.path === '/shared') return <SharedScreen />;
  if (nav.path === '/fleet') return <FleetScreen />;
  return known ? <Lobby /> : null;
}
