import { lazy, Suspense, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { go, useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, EmptyState } from '@/core/ui';
import { FrayMascot } from '@/kits/rpg-art-world';
import { useContent } from '@/kits/rpg-content';
import { RpgGate, rpgLinks, useRun } from '@/kits/rpg-save';
import type { ExpeditionDoc, RunDoc } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import './expedition.css';
import { packExtras } from './logic/adapt';
import { pending, resolveEntry } from './logic/flow';
import { useCrew, useExpeditions, useRoad, useRuns, useTrips } from './road';
import type { Crew } from './road';
import { Briefing } from './screens/Briefing';
import { MapScreen } from './screens/Map';
import { NoChart } from './screens/NoChart';
import { say } from './strings';
import type { Line } from './strings';

const Summary = lazy(() => import('./screens/Summary'));
const Trader = lazy(() => import('./screens/Trader'));
const Cache = lazy(() => import('./screens/Cache'));
const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;

function Closed({ title, body }: { title: Line; body: Line }): ReactNode {
  return (
    <RpgScreen title={say('title.none')} back={rpgLinks.hub()}>
      <EmptyState icon={<FrayMascot mood="bouncy" size={104} decorative />} title={say(title)} body={say(body)} action={<Button size="lg" onClick={() => go(rpgLinks.hub())}>{say('hub')}</Button>} />
    </RpgScreen>
  );
}
const Wait = (): ReactNode => <RpgScreen title={say('title.map')} back={rpgLinks.hub()}><RpgNotice kind="loading" /></RpgScreen>;

type View = 'here' | 'brief' | 'summary';
function Trip({ crew, exp, view, other, run }: { crew: Crew; exp: ExpeditionDoc; view: View; other: string | null; run?: RunDoc }): ReactNode {
  const road = useRoad(crew, exp);
  const [unrolls, setUnrolls] = useState(false);
  if (run) return run.kind === 'trader' ? <Trader road={road} run={run} /> : <Cache road={road} run={run} />;
  if (view === 'brief') return <Briefing road={road} onSetOff={() => { setUnrolls(true); go(rpgLinks.expedition(exp.id), { replace: true }); }} />;
  if (exp.status === 'left') return <Closed title="left.title" body="left.body" />;
  if (view === 'summary' && exp.status === 'done') return <Summary road={road} />;
  if (exp.status === 'done' && !road.next) return <Summary road={road} />;
  if (exp.status === 'active' && exp.path.length === 0 && !exp.openRunId && !road.trip.briefed[crew.me]) return <Briefing road={road} onSetOff={() => setUnrolls(true)} />;
  return <MapScreen road={road} other={other} unrolls={unrolls} />;
}

/** The other active chart, for the two-way switch. */
const otherOf = (exps: readonly ExpeditionDoc[], exp: ExpeditionDoc): string | null =>
  (exp.status === 'active' ? exps.find((e) => e.status === 'active' && (e.kind === 'far') !== (exp.kind === 'far'))?.id ?? null : null);

/** `/`: whichever chart matters now, drawn in place, so that Back leaves. */
function Entry({ crew }: { crew: Crew }): ReactNode {
  const { exps, loading } = useExpeditions();
  const { trips, loading: tripsLoading } = useTrips();
  const { runs, loading: runsLoading } = useRuns();
  // only a tie-up default needs the pack; tags are on the stored map
  const chapters = [...new Set(exps.filter((e) => e.status === 'done').map((e) => e.chapterId))].filter((id) => !crew.campaign.linesTied.includes(id));
  const { index, status } = useContent(chapters.length ? chapters : undefined);
  if (loading || tripsLoading || runsLoading || (chapters.length > 0 && status === 'loading')) return <Wait />;
  const owes = (e: ExpeditionDoc): boolean => pending({
    exp: e, chapter: packExtras(index, e.chapterId) ?? undefined, tied: crew.campaign.linesTied.includes(e.chapterId), follow: trips[e.id]?.follow ?? {}, runs, returnTo: rpgLinks.expedition(e.id),
  }) !== null;
  const entry = resolveEntry(exps, trips, crew.me, now(), owes);
  const exp = entry.show === 'none' ? undefined : exps.find((e) => e.id === entry.id);
  if (!exp) return <NoChart crew={crew} exps={exps} />;
  return <Trip key={exp.id} crew={crew} exp={exp} view={entry.show === 'summary' ? 'summary' : 'here'} other={otherOf(exps, exp)} />;
}

function OneTrip({ crew, id, view }: { crew: Crew; id: string; view: View }): ReactNode {
  const { exps, loading } = useExpeditions();
  const { loading: tripsLoading } = useTrips();
  const exp = exps.find((e) => e.id === id);
  if (loading || tripsLoading) return <Wait />;
  if (!exp) return <Closed title="gone.title" body="gone.body" />;
  return <Trip key={id} crew={crew} exp={exp} view={view} other={otherOf(exps, exp)} />;
}

function OneRun({ crew, id }: { crew: Crew; id: string }): ReactNode {
  const run = useRun(id);
  const { exps, loading } = useExpeditions();
  const { loading: runsLoading } = useRuns();
  const own = run?.kind === 'trader' || run?.kind === 'cache';
  const elsewhere = run && !own ? rpgLinks.run(run) : null;
  useEffect(() => { if (elsewhere) go(elsewhere, { replace: true }); }, [elsewhere]);
  if (loading || runsLoading || elsewhere) return <Wait />;
  const exp = run && 'expeditionId' in run.origin ? exps.find((e) => e.id === (run.origin as { expeditionId: string }).expeditionId) : undefined;
  if (!run || !exp) return <Closed title="gone.title" body="gone.body" />;
  return <Trip key={id} crew={crew} exp={exp} view="here" other={null} run={run} />;
}

function Routes(): ReactNode {
  const nav = useNav();
  const crew = useCrew();
  const runId = nav.match('/r/:id')?.id;
  const brief = nav.match('/e/:id/brief')?.id;
  const summary = nav.match('/e/:id/summary')?.id;
  const id = brief ?? summary ?? nav.match('/e/:id')?.id;
  if (!crew) return <Wait />;
  if (!crew.party.me) return <Closed title="hub.none.title" body="hub.none.body" />;
  if (runId) return <OneRun key={runId} crew={crew} id={runId} />;
  if (id) return <OneTrip crew={crew} id={id} view={brief ? 'brief' : summary ? 'summary' : 'here'} />;
  return <Entry crew={crew} />;
}

export default function App(): ReactNode {
  const nav = useNav();
  if (Dev && nav.path.startsWith('/dev')) return <Suspense><Dev /></Suspense>;
  return (
    <RpgGate whenNone={<Closed title="hub.none.title" body="hub.none.body" />}>
      <Suspense fallback={<Wait />}><Routes /></Suspense>
    </RpgGate>
  );
}
