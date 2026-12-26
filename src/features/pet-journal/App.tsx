// Reed Notes: a private notebook among the reeds. Routes, and what runs when the module opens.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { CareToast, useCovePresence } from '@/kits/pet-cove-kit';
import { careNewsSeen, careUndone, useCareNews } from './care';
import { loadPrompts, usePrompts } from './content/load';
import { isEntry, needsPrompts, needsRounds, resolveEntry } from './logic/params';
import { isShelf } from './logic/pick';
import { ROUNDS } from './logic/rounds';
import { atHome, newVisit } from './query';
import Bed from './screens/Bed';
import Home from './screens/Home';
import Left from './screens/Left';
import PageView from './screens/PageView';
import RoundView from './screens/RoundView';
import Settings from './screens/Settings';
import Shelf from './screens/Shelf';
import Tides from './screens/Tides';
import TidesWrite from './screens/TidesWrite';
import { Edit, Free, One, Write } from './screens/Write';
import { settleRounds } from './settle';
import { saveQuietly, tidy, useOpenRound, usePaidRound } from './store';
import type { Who } from './store';
import { Waiting } from './ui/Nothing';

const MINUTE = 60_000;
/** Opens what is due and pays what is owed: on opening, on reconnecting, when a set changes, and once a minute. */
function useSettling(visible: boolean): void {
  const { online } = useConnection();
  const { docs } = useCollection(ROUNDS);
  const [paidRound, setPaidRound] = usePaidRound();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!visible) return undefined;
    const t = setInterval(() => setTick((n) => n + 1), MINUTE);
    return () => clearInterval(t);
  }, [visible]);
  useEffect(() => {
    void settleRounds({ now: now(), paidRound, setPaidRound });
  }, [online, docs, tick, paidRound, setPaidRound]);
}

function useTidying(who: Who): void {
  const { online } = useConnection();
  const { items } = useInbox();
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });
  const me = who.me.id;
  useEffect(() => {
    if (online) saveQuietly(tidy(latest.current));
  }, [online, me]);
}

function CareNote(): ReactNode {
  const news = useCareNews();
  if (!news) return null;
  return <CareToast key={news.result.entry.id} result={news.result} onDone={() => careNewsSeen(news)} onUndo={(undone) => { if (undone) saveQuietly(careUndone(news.target)); }} />;
}

function Redirect({ to }: { to: string }): ReactNode {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}
/** `/?new=1`, `/?tool=…`: links from other modules. */
function Entry({ who }: { who: Who }): ReactNode {
  const { query } = useNav();
  const { prompts, failed } = usePrompts();
  const { pick, loading } = useOpenRound(who);
  if ((needsPrompts(query) && !prompts && !failed) || (needsRounds(query) && loading)) return <Waiting />;
  return <Redirect to={resolveEntry(query, { hasPrompt: (id) => prompts?.some((p) => p.id === id) ?? false, openRound: pick !== null })} />;
}
function HomeAt({ who }: { who: Who }): ReactNode {
  useEffect(atHome, []);
  return <Home who={who} />;
}

function Route({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const { path } = nav;
  if (path === '/') return isEntry(nav.query) ? <Entry who={who} /> : <HomeAt who={who} />;
  if (path === '/free') return <Free who={who} />;
  if (path === '/one') return <One who={who} />;
  if (path === '/bed') return <Bed who={who} />;
  if (path === '/left') return <Left who={who} />;
  if (path === '/settings') return <Settings who={who} />;
  if (path === '/tides') return <Tides who={who} />;
  if (path === '/tides/write') return <TidesWrite key={nav.query.get('edit') ?? ''} who={who} />;
  const shelf = nav.match('/shelves/:shelf')?.shelf;
  if (isShelf(shelf)) return <Shelf key={shelf} who={who} shelf={shelf} />;
  const write = nav.match('/write/:id');
  if (write) return <Write who={who} promptId={write.id} />;
  const edit = nav.match('/page/:id/edit');
  if (edit) return <Edit key={edit.id} who={who} id={edit.id} />;
  const page = nav.match('/page/:id');
  if (page) return <PageView key={page.id} who={who} id={page.id} />;
  const round = nav.match('/tides/:round');
  if (round) return <RoundView who={who} round={round.round} />;
  return <Redirect to="/" />;
}

export default function App(): ReactNode {
  const me = useMe();
  const partner = usePartner();
  const { path } = useNav();
  const who = useMemo<Who>(() => ({ me, partner }), [me, partner]);
  const [first] = useState(path);
  useEffect(() => {
    if (first !== '/') newVisit(); // an older visit's Home may be somebody else's screen by now
    loadPrompts().catch(() => undefined); // the screens that need it say so and offer another try
  }, [first]);
  useCovePresence();
  useTidying(who);
  useSettling(path === '/' || path.startsWith('/tides'));
  return <><Route who={who} /><CareNote /></>;
}
