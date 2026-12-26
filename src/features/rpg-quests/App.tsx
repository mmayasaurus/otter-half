import { lazy, Suspense, useEffect } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { Button } from '@/core/ui';
import { NpcPortrait, RegionBackdrop } from '@/kits/rpg-art-world';
import { RpgGate, rpgLinks, useCampaign } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { ErrandPage } from './Errand';
import { Folder } from './Folder';
import { SlateProvider, useSlate } from './context';
import './slate.css';
import { TINT } from './parts';
import { Slate } from './Slate';
import { T, say } from './strings';

const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;
const toMap = (): void => go(rpgLinks.hub());

function NoCampaign(): ReactNode {
  return <RpgScreen title={say(T.title)} regionId="pebble-harbor" tint={TINT} back={rpgLinks.hub()}><RpgNotice kind="no-hero" onAction={toMap} /></RpgScreen>;
}

/** Before the first island is tied there is no slate, only an islander who has opinions about chalk. */
function Closed(): ReactNode {
  return (
    <RpgScreen title={say(T.title)} regionId="pebble-harbor" tint={TINT} back={rpgLinks.hub()}>
      <div className="relative -mx-4 -mt-4 flex h-64 items-end justify-center overflow-hidden">
        <span className="absolute inset-0" aria-hidden="true"><RegionBackdrop regionId="pebble-harbor" variant="camp" /></span>
        <span className="relative"><NpcPortrait npcId="marigold-bilge" expression="huffy" size={176} /></span>
      </div>
      <div className="relative -mt-3 flex flex-col gap-5 rounded-card bg-surface p-5 text-center shadow-card">
        <p className="font-display text-xl leading-snug font-semibold">{say(T.closed)}</p>
        <Button size="lg" block onClick={toMap}>{say(T.toMap)}</Button>
      </div>
    </RpgScreen>
  );
}

function Routes(): ReactNode {
  const nav = useNav();
  const { index, coreMissing, newer, retry } = useSlate();
  const errand = nav.match('/e/:questId')?.questId;
  const known = nav.path === '/' || nav.path === '/margin' || nav.path === '/folder' || errand !== undefined;
  const { go: goIn } = nav;
  useEffect(() => { if (!known) goIn('/', { replace: true }); }, [known, goIn]);
  if (newer || !index) {
    return (
      <RpgScreen title={say(T.title)} regionId="pebble-harbor" tint={TINT} back={rpgLinks.hub()}>
        {newer ? <RpgNotice kind="needs-update" onAction={() => location.reload()} /> : coreMissing ? <RpgNotice kind="missing-chapter" onRetry={retry} /> : <RpgNotice kind="loading" />}
      </RpgScreen>
    );
  }
  if (errand !== undefined) return <ErrandPage id={errand} />;
  if (nav.path === '/folder') return <Folder />;
  return <Slate margin={nav.path === '/margin'} />;
}

function Door(): ReactNode {
  const { campaign } = useCampaign();
  if (!campaign?.linesTied.includes('ch0')) return <Closed />;
  return <SlateProvider campaign={campaign}><Routes /></SlateProvider>;
}

export default function App(): ReactNode {
  const nav = useNav();
  if (Dev && nav.path.startsWith('/dev/')) return <Suspense><Dev /></Suspense>;
  return <RpgGate whenNone={<NoCampaign />}><Door /></RpgGate>;
}
