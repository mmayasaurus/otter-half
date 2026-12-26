// Fluff-Up: a 20-second check on your waters. Routes and the jobs that run when the module opens.
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { useCareItems, useCovePresence } from '@/kits/pet-cove-kit';
import { rememberGoals } from './bridge';
import Calendar from './screens/Calendar';
import EntryDetail from './screens/EntryDetail';
import Flow from './screens/Flow';
import Fluffed from './screens/Fluffed';
import Home from './screens/Home';
import Insights from './screens/Insights';
import Settings from './screens/Settings';
import Shared from './screens/Shared';
import { openJobs, retryCare } from './store';
import type { Who } from './store';
import { useLaunch } from './useLaunch';

/** An entry saved seconds before the connection came back is too young for the first look; this is the second. */
const SECOND_LOOK_MS = 20_000;

function useOpenJobs(who: Who): void {
  const { online } = useConnection();
  const { items } = useInbox();
  const latest = useRef({ who, items });
  useEffect(() => {
    latest.current = { who, items };
  });
  const memberId = who.me.id;
  useEffect(() => {
    const warn = (error: unknown): void => console.warn('[pet-checkin] open jobs', error);
    openJobs(latest.current.who, online, () => latest.current.items).catch(warn);
    const later = setTimeout(() => void retryCare().catch(warn), SECOND_LOOK_MS);
    return () => clearTimeout(later);
  }, [online, memberId]);
}

function Redirect({ to }: { to: string }): ReactNode {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}

export default function App(): ReactNode {
  const me = useMe();
  const partner = usePartner();
  const nav = useNav();
  const { item, query } = useLaunch();
  const who = useMemo<Who>(() => ({ me, partner }), [me, partner]);
  const goals = useCareItems();
  useEffect(() => rememberGoals(goals), [goals]);
  useCovePresence();
  useOpenJobs(who);

  // Goals saved before `/new` took parameters open the root of the module.
  if (nav.path === '/') return item ? <Redirect to={`/new${query}`} /> : <Home who={who} />;
  if (nav.path === '/new') return <Flow who={who} />;
  if (nav.path === '/calendar') return <Calendar who={who} />;
  if (nav.path === '/insights') return <Insights who={who} />;
  if (nav.path === '/shared') return <Shared who={who} />;
  if (nav.path === '/settings') return <Settings who={who} />;
  const saved = nav.match('/saved/:id');
  if (saved) return <Fluffed key={saved.id} id={saved.id} who={who} />;
  const entry = nav.match('/entry/:id');
  if (entry) return <EntryDetail key={entry.id} id={entry.id} who={who} />;
  return <Redirect to="/" />;
}
