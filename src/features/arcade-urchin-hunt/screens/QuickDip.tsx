// /run — one seeded 10×10 against the clock: free, today's dip, or a challenge.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { newId, useMe } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Badge, Button, Card, EmptyState, OtterAvatar, Screen, Skeleton } from '@/core/ui';
import {
  ArcadeShell, ChallengeBanner, LaunchNotice, ResultsScreen, formatScore, getVariant, newSeed, retryRun, submitRun, useArcadeLaunch, useBests, useChallenge,
} from '@/kits/arcade-kit';
import type { ComfortLevel, RunContext, RunOutcome, RunResult } from '@/kits/arcade-kit';
import { TEXT } from '../content/copy';
import { POOL_HOW_TO } from '../content/howto';
import { GAME } from '../data/docs';
import { useSoloRun } from '../data/useSoloRun';
import type { SoloSlot } from '../data/useSoloSave';
import { quickPool } from '../logic/layout';
import { ouchCount, percentOpen, safeCellsLeft } from '../logic/pool';
import { quickScore } from '../logic/score';
import { RULES_VERSION, SPECS } from '../logic/spec';
import { PoolPlay } from '../ui/PoolPlay';
import { RunHud } from '../ui/RunHud';
import { BoardSettings } from '../ui/Settings';
import { useTouch } from '../ui/people';
import { comfortToResume, limitFor } from './SoloPool';

const VARIANT = 'solo10';
/** Long enough to see the blankets go on, short enough not to wait. */
const END_BEAT_MS = 1100;
const RAFT_DAY = /^\d{4}-\d{2}-\d{2}$/;

interface Setup {
  id: string;
  seed: number;
  context: RunContext;
}

function slotOf(context: RunContext): SoloSlot {
  if (context.kind === 'daily') return `daily-${context.raftDay}`;
  if (context.kind === 'challenge') return `ch-${context.challengeId}`;
  return 'quick';
}

function Game({ setup, onDone, onQuit }: { setup: Setup; onDone: (r: RunResult) => void; onQuit: () => void }) {
  const { context } = setup;
  const me = useMe();
  const touch = useTouch();
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState<ComfortLevel | null>(null);
  const comfort = started ?? touch.comfort;
  const limit = limitFor(comfort);
  const run = useSoloRun({ slot: slotOf(context), spec: 'q', seed: setup.seed, ouchLimit: limit, paused });
  const { saved, state, status } = run;
  const { mine } = useBests(GAME, VARIANT);
  const challenge = useChallenge(context.kind === 'challenge' ? context.challengeId : undefined);
  const scoring = getVariant(GAME, VARIANT).score;
  // A sealed save must be for this very board.
  const save = saved.save && (context.kind === 'free' || saved.save.seed === setup.seed) ? saved.save : undefined;

  const go = (): void => {
    setStarted(save ? comfortToResume(save, touch.comfort) : touch.comfort);
    if (save) run.resume(save);
    else {
      const { first, gen } = quickPool(run.seed);
      run.beginWith(first, gen);
    }
  };

  /** Free dips only: a new seed, and the unfinished one is let go. */
  const again = (): void => {
    run.fresh(newSeed());
    setStarted(null);
    setPaused(false);
  };

  const sent = useRef(false);
  useEffect(() => {
    if (!state || status === 'open' || sent.current) return;
    sent.current = true;
    const activeMs = run.clock.read();
    const ouches = ouchCount(state);
    onDone({
      gameId: GAME, variantId: VARIANT, seed: run.seed, rulesVersion: RULES_VERSION, comfort, context, runId: setup.id, durationMs: activeMs,
      score: quickScore({ activeMs, ouches, hints: run.hints, safeCellsLeft: safeCellsLeft(state) }),
      detail: { ouches, hints: run.hints, cleared: status === 'cleared' ? 'yes' : 'no', opened: `${percentOpen(state)}%` },
    });
  }, [state, status, run.clock, run.seed, run.hints, comfort, context, setup.id, onDone]);

  const waiting = state === null;
  return (
    <ArcadeShell
      gameId={GAME} paused={paused} onPausedChange={(next) => setPaused(next && status === 'open')} onQuit={onQuit} howTo={POOL_HOW_TO} context={context} wakeLock
      onRestart={again} saved={context.kind === 'free'}
      settings={<BoardSettings note={waiting ? undefined : 'This dip is kept as you go, clock and all. Comfort changes start with the next one.'} />}
      hud={<RunHud run={run} spec="q" limit={limit} comfort={comfort} paused={paused} />}
    >
      <PoolPlay
        title="Quick Dip" spec={SPECS.q} boardKey={run.key} seed={run.seed} state={state} last={run.last} limit={limit}
        ending={status === 'open' ? undefined : status} paused={paused} frozen={waiting} touch={touch} hints={comfort === 'calm'}
        line={waiting ? 'The first splash is on the house.' : 'Quick paws, soft paws.'}
        onFirst={() => undefined} onDip={run.dip} onKelp={run.kelp} onHint={run.addHint}
      />
      {waiting && !paused && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-scrim p-5" data-testid="uh-intro">
          <Card className="w-full max-w-sm">
            {saved.loading ? <Skeleton className="h-48 w-full rounded-card" /> : (
              <div className="flex flex-col items-center gap-3 text-center">
                <OtterAvatar look={me.otter} size={84} mood="excited" />
                <p className="font-display text-2xl">Quick Dip</p>
                {challenge && <div className="w-full overflow-hidden rounded-pill"><ChallengeBanner view={challenge} /></div>}
                {context.kind === 'daily' && <Badge tone="play">Today’s dip</Badge>}
                <p className="text-ink-2">A 10 × 10 pool with {SPECS.q.urchins} urchins, against the clock. An ouch adds 15 seconds{comfort === 'calm' ? ', a hint 10' : ''}.</p>
                {context.kind === 'free' && mine && <p className="text-sm font-bold">Your best: {formatScore(scoring, mine.score)}</p>}
                <Button block size="lg" onClick={go} data-testid="uh-go">{save ? 'Pick it up again' : 'Dip'}</Button>
                {save && context.kind === 'free' && <Button block variant="ghost" onClick={again}>Start fresh</Button>}
              </div>
            )}
          </Card>
        </div>
      )}
    </ArcadeShell>
  );
}

export function QuickDip() {
  const nav = useNav();
  const launch = useArcadeLaunch(GAME, RULES_VERSION);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [done, setDone] = useState<{ result: RunResult; outcome?: RunOutcome } | null>(null);
  const start = useCallback((context: RunContext, seed: number) => {
    setDone(null);
    setSetup({ id: newId(), seed, context });
  }, []);

  const back = useCallback(() => nav.go('/', { replace: true }), [nav]);
  const today = useToday();
  const daily = nav.query.get('daily');

  // What the link asks for. Once a run stands, the live launch state (which flips to 'done') no longer matters.
  useEffect(() => {
    if (setup) return;
    if (launch.kind === 'daily' && launch.state === 'play') start({ kind: 'daily', raftDay: launch.daily.raftDay }, launch.daily.seed);
    else if (launch.kind === 'challenge' && launch.state === 'play' && launch.challenge) start({ kind: 'challenge', challengeId: launch.challenge.id }, launch.challenge.seed);
    else if (launch.kind === 'lobby') {
      // A dated link reads as 'lobby' for the moment it takes to load that day. A day that is no day, or has not come yet, never will.
      if (daily === null) start({ kind: 'free' }, newSeed());
      else if (!RAFT_DAY.test(daily) || daily > today) back();
    }
  }, [launch, setup, start, daily, today, back]);

  const free = useCallback(() => {
    nav.go('/run', { replace: true });
    start({ kind: 'free' }, newSeed());
  }, [nav, start]);
  const current = useRef<string | null>(null);
  useEffect(() => {
    current.current = setup?.id ?? null;
  }, [setup]);
  // The result is sent at once, so leaving during the last ripple loses nothing; the screen follows a beat later.
  const finish = useCallback((result: RunResult) => {
    const sending = submitRun(result);
    setTimeout(() => {
      if (current.current === result.runId) setDone({ result });
      sending.then(
        (outcome) => setDone((d) => (d?.result === result ? { result, outcome } : d)),
        (error: unknown) => console.warn('urchin hunt: submitting a dip failed', error),
      );
    }, END_BEAT_MS);
  }, []);

  const extra = useMemo(() => {
    const left = done?.result.detail?.cleared === 'no';
    return left ? <p className="text-center text-sm text-ink-2">The tide came in early: every covered cell added 6 seconds.</p> : undefined;
  }, [done]);

  if (done) {
    return (
      <ResultsScreen
        result={done.result} outcome={done.outcome} canChallenge extra={extra} onExit={back}
        onRetry={() => {
          const next = retryRun(done.result);
          if (next.context.kind === 'free') nav.go('/run', { replace: true });
          start(next.context, next.seed);
        }}
      />
    );
  }
  if (setup) return <Game key={setup.id} setup={setup} onDone={finish} onQuit={back} />;
  if (launch.kind === 'challenge' && launch.state === 'closed' && launch.challenge?.closeReason === 'version') {
    return (
      <Screen title="Quick Dip" back={back} tone="play">
        <EmptyState icon="🌊" title="This one has drifted" body={TEXT.olderChallenge} action={<Button onClick={free}>Dip a free 10×10 instead</Button>} />
      </Screen>
    );
  }
  if ((launch.kind === 'challenge' || launch.kind === 'daily') && launch.state !== 'play' && launch.state !== 'loading') {
    return <LaunchNotice launch={launch} onBack={back} onFreeRun={free} />;
  }
  return (
    <Screen title="Quick Dip" back={back} tone="play">
      <div aria-busy="true" aria-label="Loading the pool"><Skeleton className="mx-auto aspect-square w-full max-w-sm rounded-card" /></div>
    </Screen>
  );
}
