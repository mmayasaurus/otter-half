// Rising Tide and Sprint: plan the run, play it, show the results. One route per way in; all of them end up in <Runs>.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Waves } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, useMe, usePartner } from '@/core/sdk';
import { Button, Skeleton, toast } from '@/core/ui';
import { otterColors, useCalmEffects } from '@/kits/arcade-board-kit';
import {
  ArcadeShell, GhostBadge, Hud, ResultsScreen, formatScore, getVariant, newSeed, retryRun, submitRun, useBests, useChallenge,
  useComfort, useDaily, useGhost, useShellOtter, type RunOutcome, type RunResult,
} from '@/kits/arcade-kit';
import { BAIL_LINES, COPY, SPRINT_LINES, WASHED_LINES, pick } from '../content';
import { simDriver } from '../driver';
import { challengePlan, dailyPlan, echoPlan, expectsEcho, freePlan, nextPlan, type RunPlan, type Variant } from '../plan';
import { createEcho, createRecorder } from '../record';
import { COMFORT, GAME_ID, READY_STEPS, RULES_VERSION, SPRINT_STEPS, STEPS_PER_SECOND } from '../rules';
import { ControlRows } from '../settings';
import { createSim, durationOf, type SimEvent } from '../sim';
import { HOW_TO_STEPS } from '../sketch';
import { PlaySurface } from '../surface';
import { useExit } from '../useExit';

const LINE_MS = 600;
const AGAIN_GUARD_MS = 250;
const LAST_SECONDS = 10;
/** How long an echo may take to arrive before the run starts without it. */
const ECHO_WAIT_MS = 900;
const PLAN_WAIT_MS = 3000;

/** Straight into another dip from the closing line. The tap that was still playing the last run must not press it. */
function Again({ onAgain }: { onAgain: () => void }) {
  const ready = useLate(AGAIN_GUARD_MS);
  return <Button size="sm" className="pointer-events-auto" disabled={!ready} onClick={onAgain} data-testid="ts-again">{COPY.dipAgain}</Button>;
}

// ---------------------------------------------------------------- one run

interface RunProps {
  plan: RunPlan;
  runId: string;
  onOver: (result: RunResult) => void;
  onAgain: () => void;
  onQuit: () => void;
}

function Run({ plan, runId, onOver, onAgain, onQuit }: RunProps) {
  const me = useMe();
  const partner = usePartner();
  const calm = useCalmEffects();
  const otter = useShellOtter();
  const [level] = useComfort(GAME_ID);
  const { mine } = useBests(GAME_ID, plan.variant);
  const spec = getVariant(GAME_ID, plan.variant).score;
  const sprint = plan.variant === 'sprint';

  // The level a run starts with is the level it is played at.
  const [game] = useState(() => {
    const sim = createSim({ mode: plan.variant, seed: plan.seed, comfort: level });
    const recorder = sprint ? createRecorder(plan.seed, level) : undefined;
    const echo = plan.ghost ? createEcho(plan.ghost) : null;
    return { sim, recorder, echo };
  });
  const { sim, recorder, echo } = game;
  const rival = plan.echoOf === 'mine' ? me : partner;
  const driver = useMemo(() => simDriver(sim, {
    recorder, echo,
    echoLook: { label: COPY.echo, color: rival?.color ?? me.color, format: (n) => formatScore(spec, n) },
  }), [sim, recorder, echo, rival, me, spec]);
  const otters = useMemo(() => [otterColors(me)], [me]);

  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [bail, setBail] = useState('');
  const [hud, setHud] = useState({ score: 0, tide: 0, left: SPRINT_STEPS / STEPS_PER_SECOND });
  const hudNow = useRef(hud);
  const ahead = useRef(false);

  const onStep = useCallback(() => {
    const left = sprint ? Math.ceil((SPRINT_STEPS - sim.step) / STEPS_PER_SECOND) : 0;
    const was = hudNow.current;
    if (was.score === sim.score && was.tide === sim.tide && was.left === left) return;
    if (left !== was.left && left > 0 && left <= LAST_SECONDS) sfx.play('tick', { volume: 0.6 });
    if (echo?.valid) {
      const now = echo.sim.score > 0 && sim.score > echo.sim.score;
      if (now && !ahead.current) otter.cheer();
      ahead.current = now;
    }
    hudNow.current = { score: sim.score, tide: sim.tide, left };
    setHud(hudNow.current);
  }, [sim, echo, sprint, otter]);

  const onEvents = useCallback((events: readonly SimEvent[]) => {
    for (const e of events) {
      if (e.t === 'bail') setBail(pick(BAIL_LINES, sim.seed + sim.bails, 'bail'));
      else if (e.t === 'spawn') setBail('');
      else if (e.t === 'over') {
        setOver(true);
        onOver({
          gameId: GAME_ID, variantId: plan.variant, seed: plan.seed, rulesVersion: RULES_VERSION, score: sim.score,
          durationMs: durationOf(sim.step), comfort: sim.comfort, context: plan.context, runId,
          detail: {
            [COPY.detail.rows]: sim.rows, [COPY.detail.chain]: sim.bestChain, [COPY.detail.tide]: sim.tideMax,
            ...(sprint ? { [COPY.detail.bails]: sim.bails } : {}),
          },
          ghost: recorder?.finish(sim.score),
        });
      }
    }
  }, [sim, plan, runId, recorder, sprint, onOver]);

  const free = plan.context.kind === 'free';
  const objective = plan.ghost && rival
    ? <GhostBadge who={rival.id} score={plan.ghost.score} spec={spec} />
    : <span className="inline-flex items-center gap-1" title={COPY.tide(hud.tide)}><Waves size={16} aria-hidden="true" /><span className="sr-only">{COPY.tide(hud.tide)}</span><span className="nums" aria-hidden="true">{hud.tide}</span></span>;

  return (
    <ArcadeShell
      gameId={GAME_ID} paused={paused} onPausedChange={(p) => setPaused(p && !over)} onQuit={onQuit} howTo={HOW_TO_STEPS}
      settings={<ControlRows />} wakeLock resumeCountdown context={plan.context} onRestart={free ? onAgain : undefined}
      hud={(
        <Hud
          score={hud.score} timerMs={sprint ? hud.left * 1000 : undefined} timerMode="down" spec={spec} objective={objective}
          best={free && !plan.ghost ? mine?.score : undefined}
        />
      )}
    >
      <PlaySurface
        driver={driver} running={!paused && !over} covered={paused} countIn={READY_STEPS}
        previews={COMFORT[sim.comfort].previews} bag gauge echo={!!echo} otters={otters} dimmed={over}
        onStep={onStep} onEvents={onEvents}
        overlay={over ? (
          <motion.div
            className="flex flex-col items-center gap-3 rounded-card bg-surface p-4 shadow-pop" data-testid="ts-over"
            initial={calm ? { opacity: 0 } : { y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: calm ? 0.15 : 0.2 }}
          >
            {sprint && <p className="font-display text-3xl text-tone">{COPY.time}</p>}
            <p className="text-balance font-bold">{pick(sprint ? SPRINT_LINES : WASHED_LINES, sim.seed, 'over')}</p>
            {free && <Again onAgain={onAgain} />}
          </motion.div>
        ) : bail ? (
          <p className="text-balance rounded-card bg-surface p-4 font-bold shadow-pop" data-testid="ts-bail">{bail}</p>
        ) : sprint && hud.left <= LAST_SECONDS && hud.left > 0 ? (
          <motion.p
            key={hud.left} aria-hidden="true"
            className="absolute top-10 flex size-14 items-center justify-center rounded-pill bg-surface font-display text-3xl text-tone shadow-card nums"
            initial={calm ? false : { scale: 1.25 }} animate={{ scale: 1 }} transition={{ duration: 0.3 }}
          >
            {hud.left}
          </motion.p>
        ) : undefined}
      />
    </ArcadeShell>
  );
}

// ---------------------------------------------------------------- runs, one after another

function Runs({ first }: { first: RunPlan }) {
  const exit = useExit();
  const [plan, setPlan] = useState(first);
  const [runId, setRunId] = useState(newId);
  const [done, setDone] = useState<{ result: RunResult; outcome?: RunOutcome } | null>(null);
  const [shown, setShown] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const begin = (next: RunPlan): void => {
    window.clearTimeout(timer.current);
    setPlan(next);
    setRunId(newId());
    setDone(null);
    setShown(false);
  };
  const again = (): void => begin(nextPlan(plan, done ? retryRun(done.result) : { seed: newSeed(), context: { kind: 'free' } }));

  const over = useCallback((result: RunResult) => {
    setDone({ result });
    timer.current = window.setTimeout(() => setShown(true), LINE_MS);
    submitRun(result).then(
      (outcome) => setDone((now) => (now?.result === result ? { result, outcome } : now)),
      (error: unknown) => {
        console.warn('Tidestack: the run could not be sent yet', error);
        toast(COPY.savedHere);
      },
    );
  }, []);

  if (done && shown) return <ResultsScreen result={done.result} outcome={done.outcome} onRetry={again} onExit={exit} />;
  return <Run key={runId} plan={plan} runId={runId} onOver={over} onAgain={again} onQuit={exit} />;
}

// ---------------------------------------------------------------- the ways in

function Waiting() {
  return <div className="flex h-dvh flex-col gap-4 p-4 pt-safe" aria-busy="true"><Skeleton variant="card" height={360} /></div>;
}

/** True once `ms` have passed. */
function useLate(ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return late;
}

/** The first plan that is ready is the plan: what syncs in later must not change a run that has begun. */
function useLatched(plan: RunPlan | null): RunPlan | null {
  const [kept, setKept] = useState(plan);
  useEffect(() => {
    if (!kept && plan) setKept(plan);
  }, [kept, plan]);
  return kept ?? plan;
}

export function FreePlay({ variant }: { variant: Variant }) {
  const [plan] = useState(() => freePlan(variant, newSeed()));
  return <Runs first={plan} />;
}

export function EchoPlay({ whose }: { whose: 'partner' | 'mine' }) {
  const ghost = useGhost(GAME_ID, 'sprint', whose === 'mine' ? 'my-best' : 'partner-best', RULES_VERSION);
  const late = useLate(ECHO_WAIT_MS);
  const [spare] = useState(newSeed);
  const found = useMemo(() => (ghost ? echoPlan(ghost, whose) : late ? freePlan('sprint', spare) : null), [ghost, late, whose, spare]);
  const plan = useLatched(found);
  const missing = !!plan && !plan.ghost;
  useEffect(() => {
    if (missing) toast(COPY.noEcho);
  }, [missing]);
  return plan ? <Runs first={plan} /> : <Waiting />;
}

export function DailyPlay({ raftDay }: { raftDay: string }) {
  const nav = useNav();
  const daily = useDaily(raftDay);
  const late = useLate(PLAN_WAIT_MS);
  const plan = useLatched(useMemo(() => dailyPlan(daily), [daily]));
  const blocked = !plan && (!!daily || late);
  useEffect(() => {
    if (blocked) nav.go(`/?daily=${encodeURIComponent(raftDay)}`, { replace: true });
  }, [blocked, nav, raftDay]);
  return plan ? <Runs first={plan} /> : <Waiting />;
}

export function ChallengePlay({ id }: { id: string }) {
  const nav = useNav();
  const view = useChallenge(id);
  const ghost = useGhost(GAME_ID, 'sprint', { challengeId: id }, RULES_VERSION);
  const late = useLate(ECHO_WAIT_MS);
  const ready = challengePlan(view, ghost);
  const plan = useLatched(ready && (ghost || late || !expectsEcho(view)) ? ready : null);
  const blocked = !plan && !ready && (!!view || late);
  useEffect(() => {
    if (blocked) nav.go(`/?challenge=${encodeURIComponent(id)}`, { replace: true });
  }, [blocked, nav, id]);
  return plan ? <Runs first={plan} /> : <Waiting />;
}
