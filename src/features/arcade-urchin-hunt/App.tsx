// Routes of Urchin Hunt, and the deep links that land on its front door.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { EmptyState, Button, Screen } from '@/core/ui';
import { useArcadeLaunch } from '@/kits/arcade-kit';
import { TEXT } from './content/copy';
import { GAME } from './data/docs';
import { RULES_VERSION, isPoolSize } from './logic/spec';
import { HuntBoard } from './screens/HuntBoard';
import { HuntLobby } from './screens/HuntLobby';
import { Lobby } from './screens/Lobby';
import { Pools } from './screens/Pools';
import { QuickDip } from './screens/QuickDip';
import { NewPool, SharedPool } from './screens/SharedPool';
import { SoloPicker } from './screens/SoloPicker';
import { SoloPool } from './screens/SoloPool';

const MODES: Record<string, string> = { solo: '/solo', quick: '/run', pool: '/pools', hunt: '/hunt' };

function Replace({ to }: { to: string }) {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}

function Front() {
  const launch = useArcadeLaunch(GAME, RULES_VERSION);
  const params = new URLSearchParams(window.location.search);
  for (const kind of ['challenge', 'daily'] as const) {
    const value = params.get(kind);
    if (value) return <Replace to={`/run?${kind}=${encodeURIComponent(value)}`} />;
  }
  if (launch.kind === 'match') return <Replace to={`/hunt/m/${encodeURIComponent(launch.matchId)}`} />;
  if (launch.kind === 'mode' && MODES[launch.modeId]) return <Replace to={MODES[launch.modeId]!} />;
  return <Lobby />;
}

export default function App() {
  const nav = useNav();
  if (nav.match('/')) return <Front />;
  if (nav.match('/solo')) return <SoloPicker />;
  const solo = nav.match('/solo/:size');
  if (solo && isPoolSize(solo.size)) return <SoloPool key={solo.size} size={solo.size} />;
  if (nav.match('/run')) return <QuickDip />;
  if (nav.match('/pools')) return <Pools />;
  const fill = nav.match('/pool/new/:size');
  if (fill && isPoolSize(fill.size)) return <NewPool key={fill.size} size={fill.size} />;
  const pool = nav.match('/pool/:poolId');
  if (pool) return <SharedPool key={pool.poolId} poolId={pool.poolId!} />;
  if (nav.match('/hunt')) return <HuntLobby />;
  const hunt = nav.match('/hunt/m/:matchId');
  if (hunt) return <HuntBoard key={hunt.matchId} matchId={hunt.matchId!} />;
  // The match kit's own notifications link here.
  const direct = nav.match('/m/:matchId');
  if (direct) return <Replace to={`/hunt/m/${direct.matchId}`} />;
  return (
    <Screen title="Urchin Hunt" tone="play">
      <EmptyState icon="🌊" title={TEXT.poolGone} action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the shore</Button>} />
    </Screen>
  );
}
