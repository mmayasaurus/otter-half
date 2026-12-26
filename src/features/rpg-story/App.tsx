import './story.css';
import { Suspense, lazy, useEffect, useState } from 'react';
import type { JSX } from 'react';
import { go, useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { RpgGate, rpgLinks } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { Festival } from './Festival';
import { readPlace, sweep } from './local';
import { Note } from './parts';
import { PageView } from './PageView';
import { Player } from './Player';
import { STRINGS } from './strings';
import { book, useAct, useScene } from './useScene';

const Bench = import.meta.env.DEV ? lazy(() => import('./dev')) : null;
const toHub = (): void => go(rpgLinks.hub(), { replace: true });

function Bare(): JSX.Element {
  return (
    <RpgScreen title="Scenes" onBack={toHub}>
      <EmptyState icon="🪢" title={STRINGS.emptyTitle} body={STRINGS.emptyText} action={<Button size="lg" onClick={toHub}>{STRINGS.openMap}</Button>} />
    </RpgScreen>
  );
}

function Wet({ runId }: { runId: string }): JSX.Element {
  const act = useAct();
  return (
    <RpgScreen title="Scenes" onBack={toHub}>
      <EmptyState
        icon="💧" title={STRINGS.wet}
        action={<Button size="lg" loading={act.busy !== null} onClick={() => act.go('lost', async () => {
          const back = book.run(runId)?.returnTo;
          await book.lost(runId);
          go(back || rpgLinks.hub(), { replace: true });
        })}>{STRINGS.onward}</Button>}
      />
      <Note text={act.note} />
    </RpgScreen>
  );
}

function Run({ runId, as }: { runId: string; as: 'play' | 'again' | 'festival' }): JSX.Element {
  const loaded = useScene(runId);
  // decided once: finishing a scene does not turn the page under the reader
  const [over, setOver] = useState(() => readPlace(runId)?.over === true);
  if (loaded.s === 'loading') return <RpgScreen title="Scenes" onBack={toHub}><RpgNotice kind="loading" /></RpgScreen>;
  if (loaded.s === 'notice') {
    if (loaded.kind === 'wet') return <Wet runId={runId} />;
    if (loaded.kind === 'no-hero') return <RpgScreen title="Scenes" onBack={toHub}><RpgNotice kind="no-hero" onAction={toHub} /></RpgScreen>;
    const { kind, retry } = loaded;
    return (
      <RpgScreen title={loaded.title ?? 'Scenes'} onBack={toHub}>
        {kind === 'absent' ? <RpgNotice kind="error" detail={STRINGS.notHere} />
          : kind === 'offline' ? <RpgNotice kind="offline" onRetry={retry ?? (() => window.location.reload())} />
            : <RpgNotice kind={kind} onAction={kind === 'needs-update' ? () => window.location.reload() : retry ?? toHub} />}
        <div className="flex justify-center"><Button variant="ghost" onClick={toHub}>{STRINGS.openMap}</Button></div>
      </RpgScreen>
    );
  }
  const { scene } = loaded;
  if (as === 'festival') return <Festival scene={scene} />;
  // a run that ended without this page's decisions has nothing left to ask
  const shut = !scene.open && scene.walk.gate !== undefined && !scene.walk.gate.after;
  if (as === 'again' || shut || (over && !scene.open)) return <PageView scene={scene} />;
  return <Player scene={scene} onOver={() => setOver(true)} />;
}

function Routes(): JSX.Element | null {
  const nav = useNav();
  const play = nav.match('/r/:runId');
  const again = nav.match('/r/:runId/again');
  const party = nav.match('/r/:runId/festival');
  const runId = play?.runId ?? again?.runId ?? party?.runId;
  useEffect(() => { sweep(); }, []);
  if (runId) {
    const as = again ? 'again' : party ? 'festival' : 'play';
    return <Run key={`${runId}/${as}`} runId={runId} as={as} />;
  }
  if (Bench && nav.match('/dev')) return <Suspense fallback={null}><Bench /></Suspense>;
  return <Bare />;
}

export default function App(): JSX.Element {
  const nav = useNav();
  // the bench makes its own campaign
  if (Bench && nav.match('/dev')) return <Routes />;
  return <RpgGate whenNone={<Bare />}><Routes /></RpgGate>;
}
