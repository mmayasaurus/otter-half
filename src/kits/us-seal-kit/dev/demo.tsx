// Dev only, never part of the app: http://127.0.0.1:5173/src/kits/us-seal-kit/dev/demo.html
// ?page=pair|states|clams|envelopes|sheet|swipe|talk|live   ?theme=light|dark
// Every page but "live" runs on made-up people and local state, so it needs no signed-in Raft.
import { StrictMode, useEffect, useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { Moon, Sun } from 'lucide-react';
import { useSession } from '@/core/sdk';
import { EmptyState, IconButton, Spinner, Tabs, UiRoot } from '@/core/ui';
import { PeopleContext } from '../people';
import { Playground } from '../playground';
import { ClamsPage, EnvelopesPage, PairPage, SheetPage, StatesPage, SwipePage, TalkPage } from './gallery';
import { DEMO_PEOPLE } from './mock';

const PAGES = { pair: PairPage, states: StatesPage, clams: ClamsPage, envelopes: EnvelopesPage, sheet: SheetPage, swipe: SwipePage, talk: TalkPage } as const;
type Page = keyof typeof PAGES | 'live';
const TABS: { value: Page; label: string }[] = [
  { value: 'pair', label: 'Pair' }, { value: 'states', label: 'States' }, { value: 'clams', label: 'Clams' }, { value: 'envelopes', label: 'Envelopes' },
  { value: 'sheet', label: 'Opening' }, { value: 'swipe', label: 'Swipe' }, { value: 'talk', label: 'Talk later' }, { value: 'live', label: 'Live' },
];
const query = new URLSearchParams(window.location.search);

function Live(): JSX.Element {
  const { status } = useSession();
  if (status === 'loading') return <Spinner />;
  return status === 'ready' ? <Playground /> : <EmptyState title="No Raft on this phone" body="Sign in to the app first; this page then syncs for real." />;
}

function Demo(): JSX.Element {
  const [page, setPage] = useState<Page>(() => TABS.find((t) => t.value === query.get('page'))?.value ?? 'pair');
  const [dark, setDark] = useState(() => (query.get('theme') ?? document.documentElement.dataset.theme) === 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  const Body = page === 'live' ? undefined : PAGES[page];
  return (
    <main className="mx-auto min-h-dvh max-w-[480px] bg-bg text-ink">
      <header className="flex items-center justify-between px-4 pt-3">
        <h1 className="font-display text-2xl">Seal Kit</h1>
        <IconButton label={dark ? 'Day theme' : 'Night theme'} icon={dark ? Sun : Moon} onClick={() => setDark(!dark)} />
      </header>
      <div className="px-2"><Tabs label="Pages" tabs={TABS} value={page} onChange={setPage} /></div>
      <div className="flex flex-col gap-5 px-4 pt-4 pb-16">
        {Body ? <PeopleContext value={DEMO_PEOPLE}><Body /></PeopleContext> : <Live />}
      </div>
      <UiRoot />
    </main>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><Demo /></StrictMode>);
