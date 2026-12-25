// The gallery of everything in this kit, for looking at and for the browser checks. Reads its URL:
//   ?view=pacer|sound|steps|notes      which part (default pacer)
//   &pattern=even-tide &seconds=60 &gentler=1 &skipHolds=1 &controls=full|minimal|none
//   &startAt=<server ms>               a live duet        &echo=1   a duet with a soft echo
import { useEffect, useState } from 'react';
import { Button, Card, Screen, Section, SegmentedControl } from '@/core/ui';
import { now, useSession as useAppSession } from '@/core/sdk';
import { BASIS_LEGEND } from './copy';
import { BreathPacer } from './breath/BreathPacer';
import { BasisChip } from './breath/BasisChip';
import { planBreath } from './breath/clock';
import { PATTERNS, getPattern, isPatternId, lengthsFor } from './breath/patterns';
import { calmCue } from './cue';
import { SafetyNote } from './SafetyNote';
import { takeLeftover } from './session/checkpoint';
import { useSession } from './session/useSession';
import { SoundscapeBar } from './sound/SoundscapeBar';
import { engineDebug, engineLevel } from './sound/engine';
import { StepDeck } from './steps/StepDeck';
import type { BreathPacerProps, BreathPatternId, CalmCueKind, SessionSummary, StepDef } from './types';

type View = 'pacer' | 'sound' | 'steps' | 'notes';
const VIEWS: { value: View; label: string }[] = [
  { value: 'pacer', label: 'Pacer' },
  { value: 'sound', label: 'Sound' },
  { value: 'steps', label: 'Steps' },
  { value: 'notes', label: 'Notes' },
];

const SAMPLE_STEPS: StepDef[] = [
  {
    id: 'paws',
    title: 'Paws',
    body: 'Press your palms together for a slow count of five, then let them drop.',
    timeline: [
      { label: 'Squeeze', seconds: 5, cue: 'in' },
      { label: 'Let go', seconds: 15, cue: 'out' },
    ],
    alt: { label: 'One hand', body: 'Curl one hand into a loose fist, then let it open.' },
    otterPose: 'paws-up',
  },
  { id: 'three-things', title: 'Three things', body: 'Find three things you can see that are smaller than a shell.' },
  {
    id: 'shoulders',
    title: 'Shoulders',
    body: 'Lift both shoulders toward your ears, then let them slide down.',
    seconds: 20,
    alt: { label: 'Seated version', body: 'Same thing, back resting against the chair.' },
  },
];

function Report({ value }: { value: unknown }) {
  if (!value) return null;
  return (
    <pre data-summary className="overflow-x-auto rounded-card bg-surface-2 p-3 text-xs whitespace-pre-wrap text-ink-2">
      {JSON.stringify(value)}
    </pre>
  );
}

function readParams() {
  const q = new URLSearchParams(window.location.search);
  const pattern = q.get('pattern');
  const seconds = Number(q.get('seconds'));
  const startAt = Number(q.get('startAt'));
  const view = q.get('view') as View | null;
  const controls = q.get('controls') as BreathPacerProps['controls'] | null;
  return {
    view: view && VIEWS.some((v) => v.value === view) ? view : ('pacer' as View),
    patternId: (isPatternId(pattern) ? pattern : 'even-tide') as BreathPatternId,
    seconds: seconds > 0 ? seconds : 60,
    startAt: startAt > 0 ? startAt : undefined,
    echo: q.get('echo') === '1',
    gentler: q.get('gentler') === '1',
    skipHolds: q.get('skipHolds') === '1',
    controls: controls ?? 'full',
  };
}

export default function Demo() {
  const [params, setParams] = useState(readParams);
  const [view, setView] = useState<View>(params.view);
  // The address may change without a page load (Back, or a script handing both phones the same plan).
  useEffect(() => {
    const onChange = () => {
      const next = readParams();
      setParams(next);
      setView(next.view);
    };
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);
  return (
    <Screen
      title="Calm Kit"
      back={false}
      tone="cove"
      scroll={view !== 'pacer'}
      headerExtra={<SegmentedControl label="Part" options={VIEWS} value={view} onChange={setView} size="sm" />}
    >
      {view === 'pacer' && <PacerDemo key={JSON.stringify(params)} params={params} />}
      {view === 'sound' && <SoundDemo />}
      {view === 'steps' && <StepsDemo />}
      {view === 'notes' && <NotesDemo />}
    </Screen>
  );
}

function PacerDemo({ params }: { params: ReturnType<typeof readParams> }) {
  const { status, me, partner } = useAppSession();
  const [run, setRun] = useState(0);
  const [summaries, setSummaries] = useState<unknown[]>([]);
  // The shared clock and the two members are only known once the app session has settled.
  if (status === 'loading') return null;
  const mine = me?.id ?? 'demo-left';
  const theirs = partner?.id ?? 'demo-right';
  const duet = params.echo || params.startAt !== undefined;
  return (
    <div className="flex h-full flex-col gap-2" data-calls={summaries.length}>
      <BreathPacer
        key={run}
        pattern={getPattern(params.patternId)}
        seconds={params.seconds}
        gentler={params.gentler}
        skipHolds={params.skipHolds}
        startAt={params.startAt}
        otters={duet ? [mine, theirs] : [mine]}
        echo={params.echo ? [theirs] : []}
        controls={params.controls}
        resumeKey="demo.breath"
        onDone={(s) => setSummaries((list) => [...list, s])}
      />
      <Report value={summaries.at(-1)} />
      {summaries.length > 0 && params.startAt === undefined && (
        <Button
          variant="secondary"
          onClick={() => {
            setSummaries([]);
            setRun((n) => n + 1);
          }}
        >
          Again
        </Button>
      )}
    </div>
  );
}

function SoundDemo() {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLevel(engineLevel()), 200);
    return () => clearInterval(t);
  }, []);
  const debug = engineDebug();
  return (
    <div className="flex flex-col gap-5">
      <Section title="Full bar">
        <SoundscapeBar />
      </Section>
      <Section title="Compact bar">
        <SoundscapeBar compact />
      </Section>
      <p data-level={level.toFixed(4)} data-context={debug.contextState} className="nums text-sm text-ink-2">
        Level {level.toFixed(3)} · {debug.contextState}
      </p>
      <Section title="Cues">
        <div className="flex flex-wrap gap-2">
          {(['in', 'top-up', 'hold', 'out', 'tick', 'done'] as CalmCueKind[]).map((kind) => (
            <Button key={kind} size="sm" variant="secondary" onClick={() => calmCue(kind)}>
              {kind}
            </Button>
          ))}
        </div>
      </Section>
    </div>
  );
}

function StepsDemo() {
  const [run, setRun] = useState(0);
  const [summary, setSummary] = useState<unknown>(null);
  const [left, setLeft] = useState(false);
  return (
    <div className="flex min-h-full flex-col gap-3">
      {!left && (
        <StepDeck key={run} steps={SAMPLE_STEPS} safety="stretch" resumeKey="demo.steps" onDone={setSummary} onExit={() => setLeft(true)} />
      )}
      <Report value={summary} />
      {summary !== null && (
        <Button
          variant="secondary"
          onClick={() => {
            setSummary(null);
            setLeft(false);
            setRun((n) => n + 1);
          }}
        >
          Again
        </Button>
      )}
    </div>
  );
}

function NotesDemo() {
  const [leftover, setLeftover] = useState<SessionSummary | null>(null);
  const [asked, setAsked] = useState(false);
  const session = useSession({ plannedSec: 180, resumeKey: 'demo.focus', onFinish: () => undefined });
  return (
    <div className="flex flex-col gap-5">
      <Section title="Patterns" description={BASIS_LEGEND}>
        <div className="flex flex-col gap-3">
          {PATTERNS.map((p) => (
            <Card key={p.id}>
              <h3 className="font-display text-xl text-ink">{p.name}</h3>
              <p className="mb-2 text-ink-2">{p.blurb}</p>
              <BasisChip pattern={p} expanded />
              <p className="nums mt-2 text-sm text-ink-3">
                {lengthsFor(p)
                  .map((l) => `${l.label}: ${planBreath({ patternId: p.id, seconds: l.seconds, gentler: false, skipHolds: false }).cycles} breaths`)
                  .join(' · ')}
              </p>
            </Card>
          ))}
        </div>
      </Section>
      <Section title="Safety notes">
        <div className="flex flex-col items-start gap-2">
          <SafetyNote kind="breath" />
          <SafetyNote kind="stretch" compact />
          <SafetyNote kind="general" compact />
        </div>
      </Section>
      <Section title="Session timer">
        <Card>
          <p className="nums mb-3 font-display text-3xl" data-session={session.state} data-elapsed={session.elapsedSec}>
            {session.elapsedSec} s
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={session.start}>Start</Button>
            <Button size="sm" variant="secondary" onClick={session.state === 'paused' ? session.resume : session.pause}>
              {session.state === 'paused' ? 'Resume' : 'Pause'}
            </Button>
            <Button size="sm" variant="secondary" onClick={session.stop}>Stop</Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setAsked(true);
                setLeftover(takeLeftover('demo.focus'));
              }}
            >
              Take leftover
            </Button>
          </div>
          {asked && <p data-leftover className="mt-3 text-xs text-ink-2">{JSON.stringify(leftover)}</p>}
          <p className="sr-only" data-now={now()} />
        </Card>
      </Section>
    </div>
  );
}
