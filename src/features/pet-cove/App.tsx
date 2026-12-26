// Routes of the Cove (spec 3). Sheets are routes over the Float, so a reload lands on the same sheet.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { useCovePresence } from '@/kits/pet-cove-kit';
import { readDevClock } from './devClock';
import { FloatScreen } from './FloatScreen';
import type { FloatSheet } from './FloatScreen';
import { needsFirstRun } from './first/firstRun';
import { Part, warmParts } from './Part';
import { CoveProvider, useCove } from './state';

const firstRunPart = () => import('./first/FirstRun');
const mapPart = () => import('./MapScreen');
const settingsPart = () => import('./SettingsScreen');
const breathePart = () => import('./Breathe');
const NONE = {};

function Redirect({ to }: { to: string }): ReactNode {
  const nav = useNav();
  useEffect(() => { nav.go(to, { replace: true }); }, [nav, to]);
  return null;
}

function floatSheet(nav: ReturnType<typeof useNav>): FloatSheet | null {
  if (nav.match('/')) return { kind: 'none' };
  if (nav.match('/me')) return { kind: 'me' };
  if (nav.match('/partner')) return { kind: 'partner' };
  if (nav.match('/low-tide')) return { kind: 'low-tide' };
  if (nav.match('/back')) return { kind: 'back' };
  const pocket = nav.match('/pocket/:giftId');
  return pocket ? { kind: 'pocket', giftId: pocket.giftId } : null;
}

function Routes(): ReactNode {
  const nav = useNav();
  const { ready, firstRun } = useCove();
  useCovePresence();
  useEffect(() => (ready ? warmParts([mapPart, settingsPart, breathePart, firstRunPart]) : undefined), [ready]);
  if (nav.match('/map')) return <Part load={mapPart} props={NONE} />;
  if (nav.match('/settings')) return <Part load={settingsPart} props={NONE} />;
  if (nav.match('/breathe')) return <Part load={breathePart} props={NONE} />;
  if (nav.match('/first') || nav.match('/first/:step')) return <Part load={firstRunPart} props={{ step: nav.match('/first/:step')?.step ?? '' }} />;
  const sheet = floatSheet(nav);
  if (!sheet) return <Redirect to="/" />;
  if (sheet.kind === 'none' && ready && needsFirstRun(firstRun)) return <Redirect to="/first" />;
  return <FloatScreen sheet={sheet} />;
}

export default function App(): ReactNode {
  readDevClock(window.location.search, now());
  return (
    <CoveProvider>
      <Routes />
    </CoveProvider>
  );
}
