// Otter Confessions: routes. Every screen can be restored from its address.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { StageLabelsProvider } from '@/kits/party-stage-kit';
import { MODULE_ID } from './config';
import { isDeckKey } from './logic/types';
import { Bottles } from './screens/Bottles';
import { Go } from './screens/Go';
import { History } from './screens/History';
import { Lobby } from './screens/Lobby';
import { SessionScreen } from './screens/SessionScreen';
import { TitlePlaque } from './screens/TitlePlaque';

const LABELS = { followUp: { laterDone: 'On the list' } };

function Routes() {
  const nav = useNav();
  const session = nav.match('/s/:id');
  const title = nav.match('/t/:titleId');
  const wanted = nav.query.get('deck');
  const deck = isDeckKey(wanted) ? wanted : null;
  const known = nav.match('/') || (nav.match('/new') && deck) || nav.match('/bottles') || nav.match('/history') || nav.match('/go/:blob');
  const lost = !session && !title && !known;
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);

  if (session) return <SessionScreen key={session.id} id={session.id!} />;
  if (title) return <TitlePlaque key={title.titleId} id={title.titleId!} />;
  if (nav.match('/bottles')) return <Bottles deck={deck ?? 'which'} />;
  if (nav.match('/history')) return <History />;
  if (nav.match('/go/:blob')) return <Go />;
  return <Lobby dealing={nav.match('/new') ? deck : null} />;
}

export default function App() {
  return (
    <PartyProviders moduleId={MODULE_ID}>
      <StageLabelsProvider value={LABELS}><Routes /></StageLabelsProvider>
    </PartyProviders>
  );
}
