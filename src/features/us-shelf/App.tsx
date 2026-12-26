// The Shelf: what are we watching, and what did we think? (docs/specs/us/us-shelf.md)
import { useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { WaveLanding } from '@/kits/us-common-kit';
import { ItemScreen } from './screens/Item';
import { ShelfHome } from './screens/ShelfHome';
import { Tonight } from './screens/Tonight';
import { ShelfProvider } from './shelf';
import './shelf.css';

export default function App(): ReactElement {
  return (
    <ShelfProvider>
      <WaveLanding />
      <Routes />
    </ShelfProvider>
  );
}

function Routes(): ReactElement {
  const nav = useNav();
  const adding = nav.match('/new') !== null;
  const item = nav.match('/item/:itemId');
  if (nav.match('/') || adding) return <ShelfHome tab="want" adding={adding} />;
  if (nav.match('/going')) return <ShelfHome tab="going" adding={false} />;
  if (nav.match('/done')) return <ShelfHome tab="done" adding={false} />;
  if (item?.itemId) return <ItemScreen key={item.itemId} id={item.itemId} />;
  if (nav.match('/tonight')) return <Tonight />;
  return <Elsewhere to={nav.match('/night/:nightId') ? '/tonight' : '/'} />;
}

function Elsewhere({ to }: { to: string }): null {
  const { go } = useNav();
  useEffect(() => go(to, { replace: true }), [go, to]);
  return null;
}
