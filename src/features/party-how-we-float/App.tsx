// How We Float: routes. Every screen can be restored from its address.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { StageLabelsProvider } from '@/kits/party-stage-kit';
import { SilentWithdraw, useTidyCards } from './hooks/useCards';
import { useShelf } from './hooks/useShelf';
import { Cover } from './screens/Cover';
import { Go } from './screens/Go';
import { History } from './screens/History';
import { SavedCard } from './screens/SavedCard';
import { SessionScreen } from './screens/Session';
import { ShelfScreen } from './screens/Shelf';
import { MODULE_ID } from './types';

const LABELS = { followUp: { laterDone: 'On the list' } };

function Routes() {
  const nav = useNav();
  const shelf = useShelf();
  useTidyCards(shelf.stored);
  const edit = nav.match('/s/:id/edit'); // Change an answer
  const session = nav.match('/s/:id') ?? edit;
  const card = nav.match('/r/:id');
  const cover = nav.match('/q/:quizId');
  const past = nav.match('/history/:quizId');
  const all = nav.match('/history');
  const go = nav.match('/go/:blob');
  const lost = !session && !card && !cover && !past && !all && !go && !nav.match('/');
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);

  if (session) return <SessionScreen key={session.id} id={session.id!} shelf={shelf} editing={Boolean(edit)} />;
  if (card) return <SavedCard key={card.id} id={card.id!} shelf={shelf} />;
  if (cover) return <Cover key={cover.quizId} quizId={cover.quizId!} shelf={shelf} />;
  if (past) return <History shelf={shelf} quizId={past.quizId!} />;
  if (all) return <History shelf={shelf} />;
  if (go) return <Go shelf={shelf} />;
  return <><ShelfScreen shelf={shelf} />{shelf.hidden.map((s) => <SilentWithdraw key={s.id} id={s.id} />)}</>;
}

export default function App() {
  return (
    <PartyProviders moduleId={MODULE_ID}>
      <StageLabelsProvider value={LABELS}><Routes /></StageLabelsProvider>
    </PartyProviders>
  );
}
