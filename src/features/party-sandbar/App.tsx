// The Sandbar: one store around every screen, the routes, and the way to the first-visit welcome.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { link, useNav } from '@/core/nav';
import { db, setPresenceArea } from '@/core/sdk';
import { settings } from '@/core/services';
import { Screen, Skeleton } from '@/core/ui';
import { PartyProviders } from '@/kits/party-play-kit';
import { HERE } from './links';
import { Comfort } from './screens/Comfort';
import { Home } from './screens/Home';
import { Intro, INTRO_SEEN } from './screens/Intro';
import { Shelf, type ShelfView } from './screens/Shelf';
import { Stash } from './screens/Stash';
import { StashSlot } from './screens/StashSlot';
import { Stories } from './screens/Stories';
import { BottleProbes } from './store/bottles';
import { SandbarStoreProvider } from './store/store';
import { flushTold } from './store/told';
import { COMMON } from './strings';

/** My partner's phone learns that I am on the Sandbar, never on which of its screens. */
setPresenceArea([link(HERE)], link(HERE));

/** Where my settings live (docs/api/services.md); only ever loaded here, never written. */
const MY_SETTINGS = 'core.mysettings';
const LOAD_LIMIT_MS = 2500;
const introSeen = () => settings.getMine<boolean>(INTRO_SEEN, false);

/**
 * Home, or the welcome on a first visit. "Not seen" is believed only once the settings have really been fetched
 * (or cannot be): on a new phone the local copy starts out empty, and nobody is welcomed twice.
 */
function FrontDoor() {
  const nav = useNav();
  const [state, setState] = useState<'home' | 'asking' | 'welcome'>(() => (introSeen() ? 'home' : 'asking'));
  useEffect(() => {
    if (state !== 'asking') return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => { timer = setTimeout(resolve, LOAD_LIMIT_MS); });
    void Promise.race([db.load(MY_SETTINGS).then(() => undefined, () => undefined), limit]).then(() => {
      if (live) setState(introSeen() ? 'home' : 'welcome');
    });
    return () => { live = false; clearTimeout(timer); };
  }, [state]);
  useEffect(() => { if (state === 'welcome') nav.go('/intro', { replace: true }); }, [state, nav]);
  if (state === 'home') return <Home />;
  return (
    <Screen title={COMMON.feature}>
      <div className="flex flex-col gap-5" aria-busy="true">
        <Skeleton className="h-[8.25rem] rounded-card" /><Skeleton className="h-24 rounded-card" /><Skeleton className="h-28 rounded-card" />
      </div>
    </Screen>
  );
}

function shelfView(nav: ReturnType<typeof useNav>): ShelfView | null {
  if (nav.match('/shelf')) return { tab: 'keepsakes' };
  if (nav.match('/shelf/stickers')) return { tab: 'stickers' };
  if (nav.match('/shelf/titles')) return { tab: 'titles' };
  const kind = nav.match('/shelf/k/:kind')?.kind;
  return kind ? { kind } : null;
}

function Routes() {
  const nav = useNav();
  const view = shelfView(nav);
  const openId = nav.match('/shelf/i/:id')?.id ?? null;
  // An open keepsake lies over the shelf screen it was opened from; a link from the feed lies over the shelf.
  const under = useRef<ShelfView | null>(null);
  useEffect(() => { if (view) under.current = view; else if (!openId) under.current = null; });
  if (view || openId) return <Shelf view={view ?? under.current ?? { tab: 'keepsakes' }} openId={openId} cameFromShelf={under.current !== null} />;
  if (nav.match('/intro')) return <Intro />;
  if (nav.match('/stories')) return <Stories />;
  if (nav.match('/stash')) return <Stash />;
  const deckId = nav.match('/stash/:deckId')?.deckId;
  if (deckId) return <StashSlot deckId={deckId} />;
  if (nav.match('/comfort')) return <Comfort />;
  return <FrontDoor />;
}

export default function App() {
  // Runs before PartyProviders lets go of play-kit, so a story ticked just before leaving is still recorded.
  useLayoutEffect(() => {
    window.addEventListener('pagehide', flushTold);
    return () => {
      window.removeEventListener('pagehide', flushTold);
      flushTold();
    };
  }, []);
  return (
    <PartyProviders moduleId={HERE}>
      <SandbarStoreProvider probes={<BottleProbes />}><Routes /></SandbarStoreProvider>
    </PartyProviders>
  );
}
