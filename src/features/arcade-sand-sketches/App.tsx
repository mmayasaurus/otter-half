import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { useSettle } from './data/settle';
import { usePeople, useRescue } from './data/store';
import { BoardScreen } from './screens/BoardScreen';
import { DrawScreen } from './screens/DrawScreen';
import { GalleryItemScreen, GalleryScreen } from './screens/GalleryScreen';
import { GiftScreen } from './screens/GiftScreen';
import { Lobby } from './screens/Lobby';
import { PackScreen } from './screens/PackScreen';
import { PatternScreen } from './screens/PatternScreen';
import { PlayScreen } from './screens/PlayScreen';
import { TogetherScreen } from './screens/TogetherScreen';
import { WrapScreen } from './screens/WrapScreen';
import { Blank } from './ui/Frame';
import { redirectOf } from './logic/redirect';

export default function App() {
  const nav = useNav();
  const people = usePeople();
  useSettle(people);
  const ready = useRescue(people.me.id);
  const redirect = nav.path === '/' ? redirectOf(nav.query) : null;
  useEffect(() => { if (redirect) nav.go(redirect, { replace: true }); }, [redirect, nav]);
  if (redirect || !ready) return <Blank />;

  const play = nav.match('/play/:id');
  if (play) return <PlayScreen key={play.id} puzzleId={play.id!} />;
  const board = nav.match('/board/:id');
  if (board) return <BoardScreen key={board.id} id={board.id!} />;
  const gift = nav.match('/gift/:id');
  if (gift) return <GiftScreen key={gift.id} id={gift.id!} />;
  const item = nav.match('/gallery/:key');
  if (item) return <GalleryItemScreen key={item.key} itemKey={item.key!} />;
  if (nav.match('/pack')) return <PackScreen />;
  if (nav.match('/together')) return <TogetherScreen />;
  if (nav.match('/draw/wrap')) return <WrapScreen />;
  if (nav.match('/draw')) return <DrawScreen />;
  if (nav.match('/pattern')) return <PatternScreen />;
  if (nav.match('/gallery')) return <GalleryScreen />;
  return <Lobby />;
}
