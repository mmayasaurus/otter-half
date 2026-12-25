import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { ID } from './config';
import { useBackground } from './hooks/useBackground';
import { Bottles } from './screens/Bottles';
import { Easel } from './screens/Easel';
import { Gallery, GalleryDetail } from './screens/Gallery';
import { Go } from './screens/Go';
import { Lobby } from './screens/Lobby';
import { RoundScreen } from './screens/RoundScreen';
import { SetScreen } from './screens/SetScreen';
import { useSets } from './store/sets';
import { DriftedAway, PageWidth, PaperSkeleton, RoundShell } from './ui/Page';

export default function App() {
  return (
    <PartyProviders moduleId={ID}>
      <Routes />
    </PartyProviders>
  );
}

function Routes() {
  const nav = useNav();
  useBackground();
  if (nav.path === '/') return <Lobby />;
  if (nav.match('/draw')) return <Easel />;
  if (nav.match('/gallery')) return <Gallery />;
  if (nav.match('/bottles')) return <Bottles />;
  if (nav.match('/go/:blob')) return <Go />;
  const round = nav.match('/m/:id')?.id;
  if (round) return <RoundScreen key={round} id={round} />;
  const set = nav.match('/set/:id')?.id;
  if (set) return <SetScreen key={set} id={set} />;
  const doodle = nav.match('/d/:month/:id');
  if (doodle) return <GalleryDetail key={doodle.id} month={doodle.month!} id={doodle.id!} />;
  const alias = nav.match('/s/:id')?.id;
  if (alias) return <Alias id={alias} />;
  return <RoundShell><DriftedAway title="There is nothing on this page." /></RoundShell>;
}

/** Sandbar links do not say whether they mean a set or a round. */
function Alias({ id }: { id: string }) {
  const nav = useNav();
  const { sets, loading } = useSets();
  const to = loading ? null : sets.some((s) => s.id === id) ? `/set/${id}` : `/m/${id}`;
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return <RoundShell><PageWidth><PaperSkeleton line="Unrolling the page." /></PageWidth></RoundShell>;
}
