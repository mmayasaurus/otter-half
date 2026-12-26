// Something Fishy: routes. Every screen can be restored from its address.
import { useEffect } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { StageLabelsProvider } from '@/kits/party-stage-kit';
import { MODULE_ID } from './config';
import { Go } from './screens/Go';
import { History } from './screens/History';
import { Lobby } from './screens/Lobby';
import { SessionScreen } from './screens/SessionScreen';
import { SoloScreen } from './screens/SoloRun';
import { TailsSet } from './screens/TailsSet';
import { NewTale } from './screens/TaleEditor';

const LABELS = { followUp: { laterDone: 'On the list' } };

function Routes(): JSX.Element {
  const nav = useNav();
  const session = nav.match('/s/:id');
  const solo = nav.match('/solo/:id');
  const set = nav.match('/tails/m/:id');
  const known = ['/', '/new', '/tails/new', '/history', '/go/:blob'].some((r) => nav.match(r));
  const lost = !session && !solo && !set && !known;
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);

  if (session) return <SessionScreen key={session.id} id={session.id!} />;
  if (solo) return <SoloScreen key={solo.id} id={solo.id!} />;
  if (set) return <TailsSet key={set.id} id={set.id!} />;
  if (nav.match('/tails/new')) return <NewTale />;
  if (nav.match('/history')) return <History />;
  if (nav.match('/go/:blob')) return <Go />;
  return <Lobby dealing={Boolean(nav.match('/new'))} />;
}

export default function App(): JSX.Element {
  return (
    <PartyProviders moduleId={MODULE_ID}>
      <StageLabelsProvider value={LABELS}><Routes /></StageLabelsProvider>
    </PartyProviders>
  );
}
