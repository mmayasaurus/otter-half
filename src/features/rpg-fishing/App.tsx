import { lazy, Suspense, useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { Button, EmptyState, toast } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { RpgGate, rpgLinks, useCampaign } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { entryOf, spotOf } from './content';
import { T } from './content/lines';
import { say } from './say';
import { FishingProvider, useFishing } from './state/useFishing';
import { Book } from './ui/Book';
import { Page } from './ui/Page';
import { Quay } from './ui/Quay';
import { Water } from './ui/Water';

const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;
/** The feature opens with the second island; its spots each open with their own. */
const OPENS = 'ch1';

function Closed(): ReactNode {
  return (
    <RpgScreen title={say(T.title)} subtitle={say(T.tagline)} regionId="pebble-harbor" back={rpgLinks.hub()}>
      <EmptyState
        icon={<FrayMascot mood="holding" size={132} />} title={say(T.closedTitle)} body={say(T.closedBody)}
        action={<Button size="lg" onClick={() => go(rpgLinks.hub())}>{say(T.toHub)}</Button>}
      />
    </RpgScreen>
  );
}

function Rooms(): ReactNode {
  const nav = useNav();
  const f = useFishing();
  const spotId = nav.match('/spot/:spotId')?.spotId;
  const pageId = nav.match('/book/:speciesId')?.speciesId;
  const spot = spotOf(spotId);
  const entry = entryOf(pageId);
  const sit = spot && f.spots.some((s) => s.open && s.spot.id === spot.id) ? spot : undefined;
  const { go: to } = nav;
  const lost = pageId && !entry ? '/book' : nav.path !== '/' && nav.path !== '/book' && !sit && !entry ? '/' : null;
  useEffect(() => { if (lost) to(lost, { replace: true }); }, [lost, to]);

  if (sit) return f.loading ? <RpgScreen title={sit.name} regionId={sit.regionId} onBack={() => to('/')}><RpgNotice kind="loading" /></RpgScreen> : <Water key={sit.id} spot={sit} />;
  if (entry) return <Page key={entry.def.id} entry={entry} />;
  if (nav.path === '/book') return <Book />;
  return <Quay />;
}

function Door(): ReactNode {
  const { campaign } = useCampaign();
  const joint = useCallback(() => { toast(say(T.joint), { tone: 'pearl', icon: '🪝', duration: 4500 }); }, []);
  if (!campaign?.linesTied.includes(OPENS)) return <Closed />;
  return <FishingProvider campaign={campaign} onJoint={joint}><Rooms /></FishingProvider>;
}

export default function App(): ReactNode {
  const nav = useNav();
  if (Dev && nav.path.startsWith('/dev/')) return <Suspense><Dev /></Suspense>;
  return <RpgGate whenNone={<Closed />}><Door /></RpgGate>;
}
