// "Us": routes, the one-time setup and the things that run whichever screen is open.
import { useCallback, useEffect, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { useUs, WaveLanding } from '@/kits/us-common-kit';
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

  return (
    <>
      <WaveLanding />
      <Routes onSetupOver={endSetup} />
    </>
  );
}

function Routes({ onSetupOver }: { onSetupOver(): void }): ReactElement | null {
  const { path, match } = useNav();
  const milestone = match('/milestone/:id');
  const date = match('/date/:id');
  const draft = match('/dates/new/:kind');
  if (path === '/') return <UsPage />;
  if (path === '/setup') return <SetupScreen onOver={onSetupOver} />;
  if (path === '/milestones') return <MilestonesScreen />;
  if (milestone) return <MilestonesScreen focus={milestone.id} />;
  if (path === '/dates') return <DatesScreen route={{ open: 'none' }} />;
  if (path === '/dates/new') return <DatesScreen route={{ open: 'new', kind: null }} />;
  if (draft) return <DatesScreen route={{ open: 'new', kind: asKind(draft.kind) }} />;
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
