import { useEffect } from 'react';
import { useSearch } from 'wouter';
import { useNav } from '@/core/nav';
import { Board } from './screens/Board';
import { Gallery } from './screens/Gallery';
import { GalleryDetail } from './screens/GalleryDetail';
import { Lobby } from './screens/Lobby';
import { NewMosaic } from './screens/NewMosaic';

/** Where a deep link at the lobby really wants to go (spec section 3). */
export function launchPath(search: string): string | null {
  const q = new URLSearchParams(search);
  const blob = q.get('blob');
  if (blob) return `/new?blob=${encodeURIComponent(blob)}`;
  const match = q.get('match');
  if (match) return `/p/${encodeURIComponent(match)}`;
  const mode = q.get('mode');
  if (mode === 'new') return '/new';
  if (mode === 'gift') return '/new?gift=1';
  return mode === 'gallery' ? '/gallery' : null;
}

export default function App() {
  const nav = useNav();
  // The one place this feature reads the query string: useNav() carries the path only.
  const search = useSearch();
  const { path } = nav;
  const board = nav.match('/p/:id');
  const detail = nav.match('/gallery/:id');
  const home = path === '/';
  const known = home || path === '/new' || path === '/gallery' || !!board || !!detail;
  const to = !known ? '/' : home ? launchPath(search) : null;
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
  }, [to, nav]);
  if (to) return null;
  if (board) return <Board key={board.id} id={board.id} />;
  if (detail) return <GalleryDetail id={detail.id} />;
  if (path === '/gallery') return <Gallery />;
  if (path === '/new') {
    const q = new URLSearchParams(search);
    return <NewMosaic key={search} gift={q.get('gift') === '1'} blob={q.get('blob') ?? undefined} again={q.get('again') ?? undefined} />;
  }
  return <Lobby />;
}
