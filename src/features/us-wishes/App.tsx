// Wishes: three rooms (Someday, Wishlists, Stash) and the screens behind them (spec 3.0).
import { useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useUs } from '@/kits/us-common-kit';
import { LiveRegion, Redirect } from './components/common';
import { Lid } from './components/Lid';
import { COPY } from './copy';
import { WishesContext } from './hooks';
import { routes } from './refs';
import { useDailyPurge, useDigests, useRewards } from './runners';
import { DoneForm } from './screens/DoneForm';
import { DreamDetail } from './screens/DreamDetail';
import { Gifts, GiftPage } from './screens/GiftCard';
import { GiveFlow } from './screens/GiveFlow';
import { Made } from './screens/Made';
import { Removed, RemovedIdeas } from './screens/Removed';
import { Someday } from './screens/Someday';
import { Stash } from './screens/Stash';
import { NewIdea, StashItem } from './screens/StashEditor';
import { Wishlists } from './screens/Wishlists';
import './wishes.css';

export default function App(): ReactElement {
  const { me, partner, profile, today } = useUs();
  const value = useMemo(() => ({ me, partner, profile, today, name: partner?.name ?? COPY.partner }), [me, partner, profile, today]);
  return (
    <WishesContext value={value}>
      <Runners />
      <Routes />
      <LiveRegion />
    </WishesContext>
  );
}

function Runners(): null {
  useRewards();
  useDigests();
  useDailyPurge();
  return null;
}

function Routes(): ReactElement {
  const { path, match } = useNav();
  if (path === routes.stash || path.startsWith(`${routes.stash}/`)) return <Lid><StashRoutes /></Lid>;
  switch (path) {
    case routes.home: return <Someday key="someday" adding={false} />;
    case routes.add: return <Someday key="someday" adding />;
    case routes.made: return <Made />;
    case routes.gifts: return <Gifts />;
    case routes.removed: return <Removed />;
    case routes.mine: return <Wishlists side="mine" />;
    case routes.theirs: return <Wishlists side="theirs" />;
    case '/lists': return <Redirect to={routes.mine} />;
  }
  const done = match('/dream/:id/done');
  if (done) return <DoneForm key={done.id} id={done.id} />;
  const dream = match('/dream/:id');
  if (dream) return <DreamDetail key={dream.id} id={dream.id} />;
  const gift = match('/gift/:id');
  if (gift) return <GiftPage key={gift.id} id={gift.id} />;
  return <Redirect to={routes.home} />;
}

function StashRoutes(): ReactElement {
  const { path, match } = useNav();
  if (path === routes.stash) return <Stash />;
  if (path === routes.stashNew) return <NewIdea />;
  if (path === routes.stashRemoved) return <RemovedIdeas />;
  const give = match('/stash/:id/give');
  if (give) return <GiveFlow key={give.id} id={give.id} />;
  const item = match('/stash/:id');
  if (item) return <StashItem key={item.id} id={item.id} />;
  return <Redirect to={routes.home} />;
}
