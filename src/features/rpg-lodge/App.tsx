import { lazy, Suspense, useEffect } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { NpcPortrait, REGION_PALETTES } from '@/kits/rpg-art-world';
import type { Campaign } from '@/kits/rpg-save';
import { STATION_IDS, RpgGate, rpgLinks, rpgMoments, useCampaign } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { Beam } from './Beam';
import { Bunk } from './Bunk';
import { CeremonyHost } from './Ceremony';
import { Docket } from './Docket';
import { ErrandPicker } from './Errands';
import { LodgeProvider, useLodge } from './lodge';
import './lodge.css';
import { LodgerDetail, Lodgers } from './Lodgers';
import type { Slot } from './model';
import { slotsAt } from './model';
import { Shed } from './Shed';
import { StationSheet } from './StationSheet';
import { T, say } from './strings';

const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;
const TINT = REGION_PALETTES['pebble-harbor']!.a;

function Closed({ title, body }: { title: string; body: string }): ReactNode {
  return (
    <RpgScreen title={say(T.title)} regionId="pebble-harbor" tint={TINT} back={rpgLinks.hub()}>
      <EmptyState
        icon={<NpcPortrait npcId="marigold-bilge" size={112} decorative />} title={title} body={body}
        action={<Button size="lg" onClick={() => go(rpgLinks.hub())}>{say(T.toMap)}</Button>}
      />
    </RpgScreen>
  );
}

/** Every sub-screen of the lodge: the same tint, back one step. */
function Page({ title, children }: { title: string; children: ReactNode }): ReactNode {
  const nav = useNav();
  const { view, names, online } = useLodge();
  return (
    <RpgScreen title={title} {...(online ? {} : { subtitle: say(T.offline) })} regionId="pebble-harbor" tint={TINT} onBack={nav.back} party={view} {...(names ? { names } : {})}>
      {children}
    </RpgScreen>
  );
}

function Rooms(): ReactNode {
  const nav = useNav();
  const { party, view, names, levels, stations } = useLodge();
  const station = nav.match('/s/:id')?.id;
  const slot = nav.match('/errands/:slot')?.slot;
  const docket = nav.match('/docket/:id')?.id;
  const bunk = nav.match('/bunk/:chapterId')?.chapterId;
  const lodger = nav.match('/lodgers/:id')?.id;
  const page = nav.path === '/lodgers' || nav.path === '/beam' ? nav.path : docket ?? bunk ?? lodger;

  const knownStation = STATION_IDS.find((id) => id === station && (!stations || stations.some((s) => s.id === id)));
  const knownSlot = [1, 2].find((n) => String(n) === slot && n <= slotsAt(levels.bunkroom)) as Slot | undefined;
  const lost = nav.path !== '/' && !page && !knownStation && !(knownSlot && party.me);
  const { go: goIn } = nav;
  useEffect(() => { if (lost) goIn('/', { replace: true }); }, [lost, goIn]);

  if (docket) return <Page title={say(T.docketOf)}><Docket key={docket} id={docket} /></Page>;
  if (bunk) return <Page title={say(T.bunkTitle)}><Bunk key={bunk} chapterId={bunk} /></Page>;
  if (lodger) return <Page title={say(T.lodgersTitle)}><LodgerDetail key={lodger} id={lodger} /></Page>;
  if (nav.path === '/lodgers') return <Page title={say(T.lodgersTitle)}><Lodgers /></Page>;
  if (nav.path === '/beam') return <Page title={say(T.beamTitle)}><Beam /></Page>;
  return (
    <>
      <RpgScreen
        title={say(T.title)} {...(party.partnerHere ? { subtitle: say(T.bothIn) } : {})} regionId="pebble-harbor" tint={TINT}
        back={rpgLinks.hub()} party={view} {...(names ? { names } : {})}
      >
        <Shed />
      </RpgScreen>
      <StationSheet id={knownStation ?? null} />
      <ErrandPicker slot={party.me ? knownSlot ?? null : null} />
      <CeremonyHost />
    </>
  );
}

function Lodge({ campaign }: { campaign: Campaign }): ReactNode {
  useEffect(() => { void rpgMoments.firstTry('rpg-lodge'); }, []);
  return <LodgeProvider campaign={campaign}><Rooms /></LodgeProvider>;
}

function Door(): ReactNode {
  const { campaign } = useCampaign();
  if (!campaign?.linesTied.includes('ch0')) return <Closed title={say(T.closedTitle)} body={say(T.closedBody)} />;
  return <Lodge campaign={campaign} />;
}

export default function App(): ReactNode {
  const nav = useNav();
  if (Dev && nav.path.startsWith('/dev/')) return <Suspense><Dev /></Suspense>;
  return <RpgGate whenNone={<Closed title={say(T.noneTitle)} body={say(T.noneBody)} />}><Door /></RpgGate>;
}
