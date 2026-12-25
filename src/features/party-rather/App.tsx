// Rather Otter: routes. Every screen can be restored from its address.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { StageLabelsProvider } from '@/kits/party-stage-kit';
import { MODULE_ID } from './config';
import { Bottles } from './screens/Bottles';
import { Go } from './screens/Go';
import { History } from './screens/History';
import { Lobby } from './screens/Lobby';
import { SessionScreen } from './screens/SessionScreen';

const LABELS = { followUp: { laterDone: 'On the list' } };

function Routes() {
  const nav = useNav();
  const session = nav.match('/s/:id');
  const known = nav.match('/') || nav.match('/new');
  const lost = !session && !known && !nav.match('/bottles') && !nav.match('/history') && !nav.match('/go/:blob');
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);

  if (session) return <SessionScreen key={session.id} id={session.id!} />;
  if (nav.match('/bottles')) return <Bottles />;
  if (nav.match('/history')) return <History />;
  if (nav.match('/go/:blob')) return <Go />;
  return <Lobby dealing={Boolean(nav.match('/new'))} />;
}

export default function App() {
  return (
    <PartyProviders moduleId={MODULE_ID}>
      <StageLabelsProvider value={LABELS}><Routes /></StageLabelsProvider>
    </PartyProviders>
  );
}
