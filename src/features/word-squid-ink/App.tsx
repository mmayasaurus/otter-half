// Squid Ink: routes, and the records that have to be kept whichever screen is open.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { WordToastHost } from '@/kits/word-play-kit';
import { Lobby } from './screens/Lobby';
import { NoteScreen } from './screens/Note';
import { Shelf } from './screens/Shelf';
import { SoloLine, SoloPicker } from './screens/Solo';
import { SwapScreen } from './screens/Swap';
import { WriteBack, WriteScreen } from './screens/Write';
import { useShore, useSwapRecords } from './useNote';
import type { Shore } from './useNote';
import './ink.css';

/** Where the parents of deeper screens live, for the back button after a cold start. */
const PARENTS: Record<string, string> = { '/solo/tide': '/solo', '/solo/cipher': '/solo', '/write/back': '/write' };

function Elsewhere({ path }: { path: string }) {
  const nav = useNav();
  const to = PARENTS[path] ?? '/';
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}

function Routes({ shore }: { shore: Shore }) {
  const nav = useNav();
  const note = nav.match('/note/:id');
  const back = nav.match('/write/back/:id');
  const swap = nav.match('/swap/:id');
  const line = nav.match('/solo/:seal/:id');
  if (note) return <NoteScreen key={note.id} id={note.id} shore={shore} />;
  if (back) return <WriteBack key={back.id} mailId={back.id} shore={shore} />;
  if (swap) return <SwapScreen key={swap.id} id={swap.id} shore={shore} />;
  if (line && (line.seal === 'tide' || line.seal === 'cipher')) return <SoloLine seal={line.seal} lineId={line.id} />;
  if (nav.match('/write')) return <WriteScreen shore={shore} />;
  if (nav.match('/shelf')) return <Shelf shore={shore} />;
  if (nav.match('/solo')) return <SoloPicker />;
  if (nav.path === '/') return <Lobby shore={shore} />;
  return <Elsewhere path={nav.path.replace(/\/+$/, '')} />;
}

export default function App() {
  const shore = useShore();
  useSwapRecords(shore);
  return (
    <>
      <Routes shore={shore} />
      <WordToastHost placement="top" />
    </>
  );
}
