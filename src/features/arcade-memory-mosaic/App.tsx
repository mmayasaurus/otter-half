import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { useSeats } from './data';
import { launchPath } from './logic/launch';
import { Board } from './screens/Board';
import { Gallery } from './screens/Gallery';
import { GalleryDetail } from './screens/GalleryDetail';
import { Lobby } from './screens/Lobby';
import { NewMosaic } from './screens/NewMosaic';
import { useOwedShells } from './settle';

export default function App() {
  const nav = useNav();
  useOwedShells(useSeats());
  // The one place this feature reads the query string.
  const { path, query } = nav;
  const board = nav.match('/p/:id');
  const detail = nav.match('/gallery/:id');
  const home = path === '/';
  const known = home || path === '/new' || path === '/gallery' || !!board || !!detail;
  const to = !known ? '/' : home ? launchPath(query) : null;
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
  }, [to, nav]);
  if (to) return null;
  if (board) return <Board key={board.id} id={board.id} />;
  if (detail) return <GalleryDetail id={detail.id} />;
  if (path === '/gallery') return <Gallery />;
  if (path === '/new') {
    return (
      <NewMosaic
        key={query.toString()} gift={query.get('gift') === '1'} blob={query.get('blob') ?? undefined} again={query.get('again') ?? undefined}
      />
    );
  }
  return <Lobby />;
}
