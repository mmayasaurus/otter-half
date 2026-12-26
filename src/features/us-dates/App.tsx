// Dates: the deck, the Yes pile, the jar and the Passport. One read of everything, three watchers, one screen per path.
import { useEffect, useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { WaveLanding } from '@/kits/us-common-kit';
import { DeckMissing, LoadingScreen } from './components/bits';
import { MatchSheet } from './components/MatchSheet';
import { DatesContext, useDates, useDatesState, useDeck, type DatesState } from './context';
import { useAnnouncer, useDrawJanitor, useMatchWatcher, useRewardWatcher } from './watchers';
import { Deck } from './screens/Deck';
import { Hub } from './screens/Hub';
import { IdeaScreen } from './screens/Idea';
import { Jar } from './screens/Jar';
import { NewIdea } from './screens/NewIdea';
import { PassportScreen } from './screens/Passport';
import { Pile } from './screens/Pile';
import { StampDetail } from './screens/StampDetail';

export default function App(): ReactElement {
  const deck = useDeck();
  const data = useDatesState(deck.cards);
  const { cast, flush } = useAnnouncer(data);
  const { fresh, clear } = useMatchWatcher(data);
  useRewardWatcher(data);
  useDrawJanitor(data);
  const state = useMemo<DatesState>(() => ({ ...data, cast, flush }), [data, cast, flush]);
  return (
    <DatesContext value={state}>
      {deck.failed ? <DeckMissing retry={deck.retry} /> : <Route />}
      <MatchSheet ids={fresh} onClose={clear} />
      <WaveLanding />
    </DatesContext>
  );
}

function Route(): ReactElement {
  const nav = useNav();
  const { ready, ctx } = useDates();
  const idea = nav.match('/idea/:cardId');
  const edit = nav.match('/idea/:cardId/edit');
  const plan = nav.match('/plan/:planId');
  const done = nav.match('/done/:planId');
  if (!ready) {
    if (nav.path === '/deck' || idea) return <LoadingScreen title={idea ? 'Idea' : 'The Deck'} shape="card" />;
    if (nav.path === '/passport') return <LoadingScreen title="Passport" shape="grid" />;
    return nav.path === '/' ? <LoadingScreen title="Dates" shape="doors" /> : <LoadingScreen title={nav.path === '/pile' ? 'Yes pile' : nav.path === '/jar' ? 'Date Jar' : 'Dates'} />;
  }
  if (nav.path === '/') return <Hub />;
  if (nav.path === '/deck') return <Deck scout={nav.query.get('scout')} />;
  if (nav.path === '/pile') return <Pile />;
  if (nav.path === '/jar') return <Jar />;
  if (nav.path === '/passport') return <PassportScreen />;
  if (nav.path === '/new') return <NewIdea key="new" stamping={nav.query.get('stamp') === '1'} />;
  if (edit) return ctx.custom.get(edit.cardId)?.deletedAt === undefined && ctx.custom.has(edit.cardId)
    ? <NewIdea key={edit.cardId} cardId={edit.cardId} stamping={false} /> : <Redirect to={`/idea/${edit.cardId}`} />;
  if (idea) return <IdeaScreen key={idea.cardId} cardId={idea.cardId} />;
  if (done) return <StampDetail key={done.planId} planId={done.planId} />;
  if (plan) {
    const cardId = ctx.plans.get(plan.planId)?.cardId;
    return <Redirect to={cardId ? `/idea/${cardId}` : '/pile'} />;
  }
  return <Redirect to={nav.match('/draw/:drawId') ? '/jar' : '/'} />;
}

function Redirect({ to }: { to: string }): ReactElement {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return <></>;
}
