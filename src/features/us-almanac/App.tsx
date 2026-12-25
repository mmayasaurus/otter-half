// "Us": routes, the one-time setup and the things that run whichever screen is open.
import { useCallback, useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Screen, Skeleton } from '@/core/ui';
import { useUs, WaveLanding } from '@/kits/us-common-kit';
import { COPY } from './content/copy';
import { useSinceReconcile, useSweepSeen } from './hooks';
import { asKind } from './keyDateView';
import { SETTINGS, useLoaded } from './platform';
import { BiggerScreen } from './screens/BiggerScreen';
import { DatesScreen } from './screens/DatesScreen';
import { MilestonesScreen } from './screens/MilestonesScreen';
import { NumbersScreen } from './screens/NumbersScreen';
import { SetupScreen } from './screens/SetupScreen';
import { UsPage } from './screens/UsPage';

/** Setup is offered at most once each time the app is opened, whatever the settings say. */
let offered = false;

export default function App(): ReactElement | null {
  const { profile } = useUs();
  const nav = useNav();
  const [setupDone, setSetupDone] = useMySetting('us-almanac.setupDone', false);
  const loaded = useLoaded(SETTINGS);
  useSinceReconcile();
  useSweepSeen(profile.togetherSince);

  const root = nav.path === '/';
  const setup = root && loaded && !setupDone && !offered;
  useEffect(() => {
    if (!setup) return;
    offered = true;
    nav.go('/setup', { replace: true });
  }, [setup, nav]);

  const endSetup = useCallback(() => {
    void setSetupDone(true).catch((error: unknown) => console.error('us-almanac: could not finish setup', error));
  }, [setSetupDone]);

  // Known in a blink for anyone who has been here; the first time, setup should not flash up over the page.
  if (root && !setupDone && !offered) {
    return <Screen title={COPY.title}><Skeleton className="h-52" /></Screen>;
  }
  return (
    <>
      <WaveLanding />
      <Routes onSetupOver={endSetup} />
    </>
  );
}

function Routes({ onSetupOver }: { onSetupOver(): void }): ReactElement | null {
  const { path, match, query } = useNav();
  const milestone = match('/milestone/:id');
  const date = match('/date/:id');
  if (path === '/') return <UsPage />;
  if (path === '/setup') return <SetupScreen onOver={onSetupOver} />;
  if (path === '/milestones') return <MilestonesScreen />;
  if (milestone) return <MilestonesScreen focus={milestone.id} />;
  if (path === '/dates') return <DatesScreen route={{ open: 'none' }} />;
  if (path === '/dates/new') return <DatesScreen route={{ open: 'new', kind: asKind(query.get('kind')) }} />;
  if (date) return <DatesScreen route={{ open: 'date', id: date.id }} />;
  if (path === '/numbers') return <NumbersScreen />;
  if (path === '/bigger-than-an-app') return <BiggerScreen />;
  return <Elsewhere to={path === '/date' ? '/dates' : path === '/milestone' ? '/milestones' : '/'} />;
}

/** An address that is not a screen: the parent of a linked date or milestone, or a typo. */
function Elsewhere({ to }: { to: string }): null {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}
