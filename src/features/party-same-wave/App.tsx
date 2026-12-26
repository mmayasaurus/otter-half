// Same Wave: routes. Every screen can be restored from its address.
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
import { Warmup } from './screens/Warmup';

const LABELS = { followUp: { laterDone: 'On the list' } };
const KNOWN = ['/', '/new', '/warmup', '/bottles', '/history', '/go/:blob'];

function Routes() {
  const nav = useNav();
  const session = nav.match('/s/:id');
  const lost = !session && !KNOWN.some((r) => nav.match(r));
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);

  if (session) return <SessionScreen key={session.id} id={session.id!} />;
  if (nav.match('/warmup')) return <Warmup />;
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
