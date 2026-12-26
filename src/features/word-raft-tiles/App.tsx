import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import './components/raft.css';
import type { GameKind } from './game/view';
import { PartnerGameScreen, SoloGameScreen } from './screens/Game';
import { Lobby } from './screens/Lobby';
import { NewGame } from './screens/NewGame';
import { PartnerRecap, SoloRecap } from './screens/Recap';

const modeOf = (text: string | undefined): GameKind | null => (text === 'versus' || text === 'coop' || text === 'solo' ? text : null);

export default function App() {
  const nav = useNav();
  if (nav.match('/')) return <Lobby />;
  if (nav.match('/new')) return <NewGame preset={null} />;
  const mode = modeOf(nav.match('/new/:mode')?.mode);
  if (mode) return <NewGame key={mode} preset={mode} />;
  // Games that start near their end, for the end-to-end script. Development builds only.
  const late = import.meta.env.DEV ? modeOf(nav.match('/new/:mode/late')?.mode) : null;
  if (late) return <NewGame key={`${late}-late`} preset={late} late />;
  for (const [kind, base] of [['versus', '/m/:id'], ['coop', '/coop/m/:id']] as const) {
    const game = nav.match(base);
    if (game) return <PartnerGameScreen key={game.id} kind={kind} id={game.id!} />;
    const recap = nav.match(`${base}/recap`);
    if (recap) return <PartnerRecap key={recap.id} kind={kind} id={recap.id!} />;
  }
  if (nav.match('/solo')) return <SoloGameScreen />;
  if (nav.match('/solo/recap')) return <SoloRecap />;
  return <Shorewards />;
}

/** Unknown paths, and the half paths a back button can climb to. */
function Shorewards() {
  const nav = useNav();
  useEffect(() => nav.go('/', { replace: true }), [nav]);
  return null;
}
