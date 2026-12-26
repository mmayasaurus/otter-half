// Clam Clatter's routes. Everything a screen needs is in the URL, so any of them survives a reload.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { Lobby } from './screens/Lobby';
import { Sill } from './screens/Sill';
import { Solo } from './screens/Solo';
import { Wall } from './screens/Wall';

export default function App() {
  const nav = useNav();
  const variant = nav.match('/play/:variant')?.variant;
  const known = nav.path === '/' || nav.path === '/wall' || nav.path === '/sill' || variant === 'launch15' || variant === 'endless';
  useEffect(() => {
    if (!known) nav.go('/', { replace: true });
  }, [known, nav]);
  if (variant === 'launch15' || variant === 'endless') return <Solo key={variant} variant={variant} />;
  if (nav.path === '/wall') return <Wall />;
  if (nav.path === '/sill') return <Sill />;
  return known ? <Lobby /> : null;
}
