import { Suspense, lazy, useEffect } from 'react';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { COLLECTIONS, RpgGate, useCampaign, useParty } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { FirstRun } from './FirstRun';
import { Home } from './Home';
import { useSeen } from './seen';
import { S } from './strings';
import { useNoticeFilter } from './today';
import './hub.css';

const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;
const DEV_PATHS = /^\/(kit|art|dev(\/[a-z-]+)?)$/;

function Hub() {
  const nav = useNav();
  const { campaign } = useCampaign();
  const party = useParty();
  // the campaign can be here a moment before the heroes are: nobody is asked to make a Tender twice
  const { loading } = useCollection(COLLECTIONS.heroes);
  const seen = useSeen(loading ? null : { level: party.level, linesTied: campaign?.linesTied ?? NONE });
  const ready = campaign !== null && party.me !== undefined;

  const known = nav.path === '/' || (ready && (nav.path === '/settings' || nav.match('/island/:regionId') !== null));
  useEffect(() => { if (!known && !loading) nav.go('/', { replace: true }); }, [known, loading, nav]);

  if (loading) return <RpgScreen title={S.title}><RpgNotice kind="loading" /></RpgScreen>;
  return ready ? <Home seen={seen} /> : <FirstRun seen={seen} />;
}
const NONE: readonly string[] = [];

export default function App() {
  const nav = useNav();
  useNoticeFilter();
  if (Dev && DEV_PATHS.test(nav.path)) return <Suspense fallback={null}><RpgGate><Dev path={nav.path} /></RpgGate></Suspense>;
  return <RpgGate><Hub /></RpgGate>;
}
