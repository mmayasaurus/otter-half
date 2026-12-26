import { lazy, Suspense, useEffect, type JSX } from 'react';
import { useNav } from '@/core/nav';
import { Screen } from '@/core/ui';
import { RpgGate, useExpedition, useRun } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen, RpgUiProvider } from '@/kits/rpg-ui';
import { Fight, isBattle } from './Fight';
import { BackToHub } from './parts/BackToHub';
import { say, T } from './strings';
import './battle.css';

const Bench = import.meta.env.DEV ? lazy(() => import('./bench/Bench')) : null;

/** `/` has nothing of its own: it goes to the fight that is open, if there is one. */
function Door(): JSX.Element {
  const nav = useNav();
  const open = useExpedition()?.openRunId ?? '';
  const run = useRun(open);
  const fight = run && run.status === 'open' && isBattle(run.kind) ? run.id : null;
  useEffect(() => { if (fight) nav.go(`/r/${encodeURIComponent(fight)}`, { replace: true }); }, [fight, nav]);
  if (fight) return <RpgScreen title={say(T.titleUntangle)}><RpgNotice kind="loading" /></RpgScreen>;
  return <RpgScreen title={say(T.titleUntangle)}><BackToHub /></RpgScreen>;
}

function Routes(): JSX.Element {
  const nav = useNav();
  const at = nav.match('/r/:runId');
  if (at?.runId) return <Fight key={at.runId} runId={at.runId} />;
  return <Door />;
}

export default function App(): JSX.Element {
  const nav = useNav();
  if (Bench && (nav.match('/bench') || nav.match('/bench/:look'))) return <Suspense fallback={<Screen title="Bench"><RpgNotice kind="loading" /></Screen>}><Bench /></Suspense>;
  return (
    <RpgUiProvider>
      <RpgGate whenNone={<RpgScreen title={say(T.titleUntangle)}><BackToHub /></RpgScreen>}><Routes /></RpgGate>
    </RpgUiProvider>
  );
}
