// Tandem. Routes: / · /breath · /breath/solo · /breath/record · /breath/echo/:echoId · /lantern · /lantern/lullaby · /raft.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { day } from '@/core/services';
import { useSoundscape } from '@/kits/pet-calm-kit';
import { useCovePresence } from '@/kits/pet-cove-kit';
import { lanternSpeed } from './constants';
import { closeForgottenLantern } from './data/care';
import { dropLine, useCarried } from './data/line';
import { resolveTool } from './logic/params';
import { RitualProvider, useRitual } from './ritual';
import { BreathMenu } from './screens/BreathMenu';
import { EchoPlay } from './screens/EchoPlay';
import { EchoRecord } from './screens/EchoRecord';
import { Home } from './screens/Home';
import { Lantern } from './screens/Lantern';
import { Lullaby } from './screens/Lullaby';
import { Raft } from './screens/Raft';
import { quietly, useOnce } from './screens/shared';
import { SoloBreath } from './screens/SoloBreath';

/** Things that settle themselves whenever Tandem opens: a lantern left burning, and lines that are done. */
function useHousekeeping(): void {
  const { fast, held } = useRitual();
  const carried = useCarried();
  const put = useRef(new Set<string>());
  useOnce(() => quietly('closing a forgotten lantern', closeForgottenLantern({ speed: lanternSpeed(fast), held })));
  useEffect(() => {
    // Today's ticks stay until tomorrow, so Today can still show them and "Undo" still works.
    const today = day.today();
    for (const item of carried) {
      if (!item.doneOn || item.doneOn >= today || put.current.has(item.id)) continue;
      put.current.add(item.id);
      void dropLine(item.id);
    }
  }, [carried]);
}

function Routes(): ReactNode {
  const nav = useNav();
  const { params } = useRitual();
  useCovePresence();
  useHousekeeping();
  // Holding the sound here lets a soundscape drift on from the lantern to the lullaby and the raft.
  useSoundscape();
  const tool = nav.path === '/' ? resolveTool(params) : null;
  const echoId = nav.match('/breath/echo/:echoId')?.echoId;
  const screen = tool ? null
    : echoId ? <EchoPlay key={echoId} echoId={echoId} />
    : nav.match('/breath') ? <BreathMenu />
    : nav.match('/breath/solo') ? <SoloBreath />
    : nav.match('/breath/record') ? <EchoRecord />
    : nav.match('/lantern') ? <Lantern />
    : nav.match('/lantern/lullaby') ? <Lullaby />
    : nav.match('/raft') ? <Raft />
    : nav.path === '/' ? <Home /> : undefined;
  // "/breath/echo" alone is where "back" from a cold notification leads.
  const redirect = tool ?? (screen === undefined ? (nav.match('/breath/echo') ? '/breath' : '/') : null);
  useEffect(() => { if (redirect) nav.go(redirect, { replace: true }); }, [redirect, nav]);
  return screen ?? null;
}

export default function App(): ReactNode {
  const me = useMe();
  return <RitualProvider me={me}><Routes /></RitualProvider>;
}
