import { useEffect, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { useCollection, usePresence } from '@/core/sdk';
import { Screen, Skeleton, Stack } from '@/core/ui';
import { useHandoff, useUs } from '@/kits/us-common-kit';
import { createActions, flushDigests, housekeeping, later, seedOnce, setLive } from './actions';
import { COLL } from './constants';
import { ListsContext, useHistory, useLargeText, useListsApp } from './hooks';
import { routes } from './refs';
import { AddHandoff } from './screens/AddHandoff';
import { Home } from './screens/Home';
import { ListScreen } from './screens/ListScreen';
import { ListSettings } from './screens/ListSettings';
import { NewList } from './screens/NewList';
import { Removed } from './screens/Removed';
import { ShopMode } from './screens/ShopMode';
import { Staples } from './screens/Staples';
import { Templates } from './screens/Templates';
import type { ItemDoc, RunDoc } from './types';

export default function App() {
  const { me, partner, profile, today } = useUs();
  const presence = usePresence();
  const large = useLargeText();
  const value = useMemo(
    () => ({ me, partner, today, weekStartsOn: profile.weekStartsOn, large, act: createActions({ me, partner, today }) }),
    [me, partner, today, profile.weekStartsOn, large],
  );
  useEffect(() => setLive({ me, partner, today }, presence.at), [me, partner, today, presence.at]);
  useEffect(() => {
    later(seedOnce());
    // Tidying waits until the first screen has had its moment.
    const timer = setTimeout(() => later(housekeeping(today)), 4000);
    return () => clearTimeout(timer);
  }, [today]);
  useEffect(() => {
    const hide = (): void => {
      if (document.visibilityState === 'hidden') flushDigests();
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  return <ListsContext value={value}><Routes /></ListsContext>;
}

function Routes() {
  const nav = useNav();
  const waiting = useHandoff('add-items') !== null;
  const { path, go } = nav;
  const onHome = path === '/' || path === '';
  // Something was handed over: go and ask where it belongs.
  useEffect(() => {
    if (waiting && onHome) go(routes.add, { replace: true });
  }, [waiting, onHome, go]);

  const run = nav.match('/list/:id/run');
  if (run) return <ShopMode key={run.id} listId={run.id} />;
  const staples = nav.match('/list/:id/staples');
  if (staples) return <Staples key={staples.id} listId={staples.id} />;
  const settings = nav.match('/list/:id/settings');
  if (settings) return <ListSettings key={settings.id} listId={settings.id} />;
  const list = nav.match('/list/:id/item/:item') ?? nav.match('/list/:id');
  if (list) return <ListScreen key={list.id} listId={list.id} itemId={'item' in list ? (list.item as string) : undefined} />;
  if (nav.match('/new/packing')) return <NewList key="packing" packing />;
  if (nav.match('/new')) return <NewList key="new" />;
  if (nav.match(routes.templates)) return <Templates />;
  if (nav.match(routes.removed)) return <Removed />;
  if (nav.match(routes.add)) return <AddHandoff />;
  const link = nav.match('/item/:id') ?? nav.match('/done/:id') ?? nav.match('/run/:id');
  if (link) return <Resolve kind={path.split('/')[1]} id={link.id} />;
  return <Home />;
}

/** Links from chats and threads name one thing; its list is the place to see it. */
function Resolve({ kind, id }: { kind: string; id: string }) {
  const { go } = useNav();
  const { today } = useListsApp();
  const items = useCollection<ItemDoc>(COLL.items);
  const runs = useCollection<RunDoc>(COLL.runs);
  const history = useHistory();
  const found = kind === 'item' ? items.docs.find((d) => d.id === id) : kind === 'run' ? runs.docs.find((d) => d.id === id) : history.find((d) => d.id === id && d.data.kind === 'done');
  const listId = found && 'listId' in found.data ? found.data.listId : undefined;
  const loading = kind === 'item' ? items.loading : kind === 'run' ? runs.loading : false;
  const target = listId ? (kind === 'item' ? routes.item(listId, id) : routes.list(listId)) : null;
  useEffect(() => {
    if (target) return go(target, { replace: true });
    if (loading) return;
    const timer = setTimeout(() => go(routes.home, { replace: true }), 1500);
    return () => clearTimeout(timer);
  }, [target, loading, go, today]);
  return <Screen title="Lists"><Stack gap={3}><Skeleton height={56} /><Skeleton height={56} /></Stack></Screen>;
}
