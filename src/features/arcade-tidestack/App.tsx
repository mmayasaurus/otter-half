import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { LaunchNotice, useArcadeLaunch } from '@/kits/arcade-kit';
import { isVariant } from './plan';
import { GAME_ID, RULES_VERSION } from './rules';
import { Controls } from './screens/Controls';
import { Duel } from './screens/Duel';
import { Lobby } from './screens/Lobby';
import { ChallengePlay, DailyPlay, EchoPlay, FreePlay } from './screens/Play';
import { Well } from './screens/Well';

const MODE_PATHS: Readonly<Record<string, string>> = {
  endless: '/play/endless', sprint: '/play/sprint', duel: '/duel', well: '/well',
};

/** The page was reloaded on this address. Read once: later in-app navigation is not a reload. */
const reloadedOn: string | null = (() => {
  const entry = typeof performance === 'undefined' ? undefined : performance.getEntriesByType?.('navigation')[0];
  return entry && 'type' in entry && entry.type === 'reload' ? window.location.pathname : null;
})();
let reloadSpent = false;

/** Lobby, or whatever a deep link asks for. The query is translated once and leaves the address. */
function Root() {
  const nav = useNav();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  let to: string | null = null;
  if (launch.kind === 'mode') to = MODE_PATHS[launch.modeId] ?? '/';
  else if (launch.kind === 'match') to = '/well';
  else if (launch.kind === 'daily' && launch.state === 'play') to = `/play/sprint/daily/${launch.daily.raftDay}`;
  else if (launch.kind === 'challenge' && launch.state === 'play' && launch.challenge) {
    to = `/play/${launch.challenge.variantId}/challenge/${encodeURIComponent(launch.challenge.id)}`;
  }
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
  }, [to, nav]);

  if (to) return null;
  if (launch.kind === 'daily' || launch.kind === 'challenge') {
    return <LaunchNotice launch={launch} onBack={launch.clear} onFreeRun={() => nav.go('/play/sprint', { replace: true })} />;
  }
  return <Lobby />;
}

export default function App() {
  const nav = useNav();
  // Action runs are not resumable: a reload in the middle of one lands in the lobby.
  const stale = !reloadSpent && reloadedOn === nav.full && nav.path.startsWith('/play/');
  useEffect(() => {
    reloadSpent = true;
    if (stale) nav.go('/', { replace: true });
  }, [stale, nav]);
  if (stale) return null;

  if (nav.path === '/duel') return <Duel />;
  if (nav.path === '/well') return <Well />;
  if (nav.path === '/controls') return <Controls />;
  const echo = nav.match('/play/sprint/echo/:whose');
  if (echo) return <EchoPlay key={nav.path} whose={echo.whose === 'mine' ? 'mine' : 'partner'} />;
  const daily = nav.match('/play/sprint/daily/:raftDay');
  if (daily) return <DailyPlay key={nav.path} raftDay={daily.raftDay} />;
  const challenge = nav.match('/play/:variant/challenge/:challengeId');
  if (challenge) return <ChallengePlay key={nav.path} id={challenge.challengeId} />;
  const free = nav.match('/play/:variant');
  if (free && isVariant(free.variant)) return <FreePlay key={nav.path} variant={free.variant} />;
  return <Root />;
}
