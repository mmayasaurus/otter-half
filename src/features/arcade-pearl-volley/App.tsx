import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartnerGate, Screen } from '@/core/ui';
import { usePartner } from '@/core/sdk';
import { useArcadeLaunch } from '@/kits/arcade-kit';
import { GAME, MODES } from './content/copy';
import { RULES_VERSION } from './logic/tuning';
import type { LiveMode, LocalMode, ModeId } from './logic/types';
import { LiveMatch } from './screens/LiveMatch';
import { Lobby } from './screens/Lobby';
import { LocalMatch } from './screens/LocalMatch';
import { FirstHowTo, useHowToSeen } from './ui/HowTo';

const LOCAL: readonly LocalMode[] = ['sofa', 'pebble', 'rally'];
const LIVE: readonly LiveMode[] = ['live', 'rally-live'];
const isMode = (id: string | undefined): id is ModeId => id !== undefined && id in MODES;

/** The lobby, or wherever an entry link points. There is no daily and no challenge here, so those just open the lobby. */
function Entry() {
  const nav = useNav();
  const launch = useArcadeLaunch(GAME, RULES_VERSION);
  const { kind, clear } = launch;
  const mode = launch.kind === 'mode' && isMode(launch.modeId) ? launch.modeId : null;
  useEffect(() => {
    if (mode) nav.go(`/${mode}`, { replace: true });
    else if (kind !== 'lobby') clear();
  }, [mode, kind, clear, nav]);
  return mode ? null : <Lobby />;
}

function Live({ mode }: { mode: LiveMode }) {
  const nav = useNav();
  const partner = usePartner();
  if (partner) return <LiveMatch key={mode} mode={mode} />;
  return (
    <Screen title={MODES[mode].title} tone="play" back={() => nav.go('/', { replace: true })}>
      <PartnerGate partner={partner} />
    </Screen>
  );
}

export default function App() {
  const nav = useNav();
  const [seen, setSeen] = useHowToSeen();
  const id = nav.match('/:mode')?.mode;
  const local = LOCAL.find((m) => m === id);
  const live = LIVE.find((m) => m === id);
  if (!local && !live) return <Entry />;
  if (!seen) return <FirstHowTo onDone={() => setSeen(true)} onBack={() => nav.go('/', { replace: true })} />;
  return local ? <LocalMatch key={local} mode={local} /> : live ? <Live mode={live} /> : null;
}
