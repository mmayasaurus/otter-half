// Fifteen Launches and Endless: a free run, today's dip or a challenge, depending on the link that opened it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { newId, now, useMe } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { confirmDialog, toast } from '@/core/ui';
import { otterColors } from '@/kits/arcade-board-kit';
import { ArcadeShell, Hud, LaunchNotice, ResultsScreen, newSeed, retryRun, submitRun, useArcadeLaunch, useBests, useComfort } from '@/kits/arcade-kit';
import type { ArcadeLaunch, RunContext, RunOutcome } from '@/kits/arcade-kit';
import { copy, line, myLine } from '../content';
import { clock } from '../data/clock';
import { GAME_ID, countEndlessHere, dropRun, endlessIsCatalogued, saveRun, useAutoFast, useEndlessBest, useFireMode, useSavedRun } from '../data/store';
import { LAUNCHES, RULES_VERSION } from '../logic/constants';
import { addActive, clamCount, isOtherState, launchSolo, newRun, resultOf, savedState, slotFor, toesIn, type LaunchOutcome } from '../logic/run';
import type { RunDoc, Variant } from '../logic/types';
import { HOW_TO_STEPS } from '../view/art';
import { Caption, FieldSkeleton, PlaySettings, useDevHook, useLeave, useOffline } from '../view/bits';
import { Field, type FieldHandle } from '../view/Field';
import { ShoreCard } from '../view/ShoreCard';
import type { LaunchPlan } from '../view/stage';

interface Assignment { context: RunContext; seed?: number }

/** The run this link asks for, when it may be played. */
function assignmentOf(launch: ArcadeLaunch): Assignment | null {
  if (launch.kind === 'daily') {
    return launch.state === 'play' ? { context: { kind: 'daily', raftDay: launch.daily.raftDay }, seed: launch.daily.seed } : null;
  }
  if (launch.kind === 'challenge') {
    return launch.state === 'play' && launch.challenge
      ? { context: { kind: 'challenge', challengeId: launch.challenge.id }, seed: launch.challenge.seed } : null;
  }
  return { context: { kind: 'free' } };
}

export function Solo({ variant }: { variant: Variant }) {
  const nav = useNav();
  const me = useMe();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  const wanted = `${variant}?${nav.query.toString()}`;
  // Once a run has begun it stays: finishing it makes its link "done", and that must not swap the screen underneath.
  const [held, setHeld] = useState<{ for: string; run: Assignment } | null>(null);
  const [freeSeed, setFreeSeed] = useState<number>();
  // Today's dip is still being read: never start a free run in its place.
  const dipPending = launch.kind === 'lobby' && /^\d{4}-\d{2}-\d{2}$/.test(nav.query.get('daily') ?? '');
  const asked = assignmentOf(launch);
  const run = held?.for === wanted ? held.run : asked;
  useEffect(() => {
    if (asked && !dipPending && held?.for !== wanted) setHeld({ for: wanted, run: asked });
  }, [asked, dipPending, held, wanted]);

  // A challenge set on the other variant belongs on the other screen.
  const other = launch.kind === 'challenge' && launch.challenge?.gameId === GAME_ID && launch.challenge.variantId !== variant ? launch.challenge : undefined;
  useEffect(() => {
    if (other) nav.go(`/play/${other.variantId}?challenge=${other.id}`, { replace: true });
  }, [other, nav]);

  const back = useLeave();
  const playFree = useCallback((seed?: number) => {
    setFreeSeed(seed);
    nav.go(`/play/${variant}`, { replace: true });
  }, [nav, variant]);

  if (other || (dipPending && held?.for !== wanted) || (launch.kind === 'challenge' && launch.state === 'loading' && !run)) return <FieldSkeleton />;
  if (!run) return <LaunchNotice launch={launch} onBack={back} onFreeRun={playFree} />;
  const seed = run.context.kind === 'free' ? freeSeed : run.seed;
  return (
    <Kept
      key={`${slotFor(variant, run.context)}.${freeSeed ?? ''}`} me={me} variant={variant} context={run.context} seed={seed}
      onFree={() => playFree()}
    />
  );
}

interface KeptProps {
  me: Member;
  variant: Variant;
  context: RunContext;
  seed?: number;
  onFree: () => void;
}

/**
 * Waits for the saved run, then hands it to the game. The cached copy can be a launch behind the server's (I played on
 * another phone): the newer wall takes over until this one is touched.
 */
function Kept(props: KeptProps) {
  const slot = slotFor(props.variant, props.context);
  const saved = useSavedRun(slot);
  const [first, setFirst] = useState<{ run: RunDoc | undefined; n: number } | null>(null);
  if (!first && !saved.loading) setFirst({ run: saved.run, n: 0 });
  const reopen = useCallback((run: RunDoc) => setFirst((f) => ({ run, n: (f?.n ?? 0) + 1 })), []);
  return first ? <Game key={first.n} {...props} slot={slot} saved={first.run} latest={saved.run} onNewer={reopen} /> : <FieldSkeleton />;
}

interface GameProps extends KeptProps {
  slot: string;
  saved: RunDoc | undefined;
  latest: RunDoc | undefined;
  onNewer: (run: RunDoc) => void;
}

function Game({ me, variant, context, seed, onFree, slot, saved, latest, onNewer }: GameProps) {
  const free = context.kind === 'free';
  const endless = variant === 'endless';
  const [comfort] = useComfort(GAME_ID);
  const [fire] = useFireMode();
  const [autoFast] = useAutoFast();
  const kitBest = useBests(GAME_ID, variant).mine?.score;
  const [ownBest, setOwnBest] = useEndlessBest();
  const best = endless ? Math.max(kitBest ?? 0, ownBest) || undefined : kitBest;
  const offline = useOffline();
  const fresh = useCallback(
    (wanted?: number): RunDoc => newRun({ variant, context, comfort, seed: wanted ?? newSeed(), runId: newId(), at: now() }),
    [variant, context, comfort],
  );
  // A link that brings its own seed starts that wall; otherwise a kept run goes on.
  const [opened] = useState(() => {
    const state = savedState(saved);
    const keep = (state === 'resume' || state === 'count') && !(free && seed !== undefined && saved!.core.seed !== seed);
    return { state, run: keep ? saved! : fresh(seed) };
  });
  // `current` is what is written down; `run` is what the screen may know, which waits until the pearls are home.
  const [run, setRun] = useState(opened.run);
  const current = useRef(run);
  const outcome = useRef<LaunchOutcome | null>(null);
  const [paused, setPaused] = useState(false);
  const exit = useLeave(useCallback(() => setPaused(false), []));
  // A run that ended before its last pearls were seen goes straight to its results.
  const [done, setDone] = useState<{ run: RunDoc; outcome?: RunOutcome; best: number } | null>(null);
  const [said, setSaid] = useState('');
  const field = useRef<FieldHandle>(null);

  const touched = useRef(false);
  const commit = useCallback((next: RunDoc): void => {
    touched.current = true;
    current.current = next;
    saveRun(me.id, slot, next);
  }, [me.id, slot]);
  useEffect(() => {
    // Newer means: neither what was opened nor what this game has written itself.
    if (!touched.current && latest && isOtherState(latest, current.current) && (!saved || isOtherState(latest, saved))) onNewer(latest);
  }, [latest, saved, onNewer]);

  // ---- time spent on a launch, without pauses
  const active = useRef({ total: 0, since: performance.now() });
  useEffect(() => {
    const t = active.current;
    if (paused) return undefined;
    t.since = performance.now();
    return () => {
      t.total += performance.now() - t.since;
    };
  }, [paused]);
  const lap = useCallback((): number => {
    const t = active.current;
    const spent = t.total + performance.now() - t.since;
    t.total = 0;
    t.since = performance.now();
    return spent;
  }, []);

  const count = useCallback((over: RunDoc, bestBefore: number): void => {
    setDone({ run: over, best: bestBefore });
    if (over.variant === 'endless' && !endlessIsCatalogued()) {
      countEndlessHere(over);
      if (over.core.rows > bestBefore) setOwnBest(over.core.rows);
      saveRun(me.id, slot, { ...over, submitted: true });
      return;
    }
    submitRun(resultOf(over)).then(
      (result) => {
        setDone((d) => (d?.run.runId === over.runId ? { ...d, outcome: result } : d));
        saveRun(me.id, slot, { ...over, submitted: true });
      },
      (error: unknown) => {
        console.warn('[clam-clatter] the run could not be counted', error);
        toast(copy.solo.notCounted, { tone: 'warn' });
      },
    );
  }, [me.id, slot, setOwnBest]);

  // Once per opening: save a brand-new run so a reload finds it, or finish counting one that was cut off.
  const began = useRef(false);
  useEffect(() => {
    if (began.current) return;
    began.current = true;
    if (opened.state === 'outdated') toast(copy.solo.updated, { key: 'cc-updated' });
    if (opened.run === saved && opened.state === 'count') count(opened.run, best ?? 0);
    else if (opened.run !== saved) saveRun(me.id, slot, opened.run);
  }, [opened, saved, count, me.id, slot, best]);

  const begin = (): void => {
    const next = fresh(free ? undefined : seed);
    lap();
    setSaid('');
    commit(next);
    setRun(next);
    setDone(null);
    setPaused(false);
  };
  const retry = (): void => {
    if (free || retryRun(resultOf(current.current)).context.kind === 'challenge') begin();
    else {
      dropRun(me.id, slot, current.current.runId);
      onFree();
    }
  };
  const leaveResults = (): void => {
    dropRun(me.id, slot, current.current.runId);
    exit();
  };
  const leave = (): void => {
    if (!free) toast(context.kind === 'daily' ? copy.solo.keptToday : copy.solo.kept);
    exit();
  };
  const startOver = async (): Promise<void> => {
    const { launches } = current.current.core;
    if (launches > 0) {
      const ok = await confirmDialog({
        title: copy.solo.startOverTitle, body: copy.solo.startOverBody(launches), confirmLabel: copy.solo.startOverYes, cancelLabel: copy.solo.startOverNo,
      });
      if (!ok) return;
    }
    begin();
  };

  const colors = otterColors(me);
  const onLaunch = (aim: number): Promise<LaunchPlan | null> => {
    const step = launchSolo(addActive(current.current, lap()), aim);
    outcome.current = step.outcome;
    commit(step.run);
    return Promise.resolve({ aim, next: step.run.core, points: !endless, flag: me.color });
  };
  const onLanded = (): void => {
    const { core } = current.current;
    const o = outcome.current!;
    setRun(current.current);
    setSaid(myLine(core.seed, core.launches, { opened: o.opened.length, bubbles: o.bubbles, sweep: o.sweep, capped: o.capped }));
  };
  const onSettled = (): void => {
    if (current.current.core.status === 'playing') return;
    current.current = addActive(current.current, lap()); // the last flight; the others are part of the next launch's time
    count(current.current, best ?? 0);
  };

  useDevHook(() => ({ core: current.current.core, runId: current.current.runId, comfort: current.current.comfort, activeMs: current.current.activeMs, at: clock() }), (aim) => field.current?.launch(aim));

  if (done) {
    return done.run.variant === 'endless' && !endlessIsCatalogued()
      ? <ShoreCard core={done.run.core} best={done.best} me={me} onRetry={retry} onExit={leaveResults} />
      : <ResultsScreen key={done.run.runId} result={resultOf(done.run)} outcome={done.outcome} onRetry={retry} onExit={leaveResults} />;
  }

  const { core } = run;
  const toes = core.status === 'playing' ? toesIn(core) : 0;
  const hint = fire === 'button' ? copy.field.hintButton : copy.field.hint;
  const words = [said || (core.launches === 0 ? hint : ''), toes > 0 ? line('toes', core.seed, core.launches) : ''].filter(Boolean).join(' ');
  return (
    <ArcadeShell
      saved gameId={GAME_ID} context={context} paused={paused} onPausedChange={setPaused} onQuit={leave} howTo={HOW_TO_STEPS}
      settings={<PlaySettings danger={free ? { label: copy.solo.startOver, onClick: () => void startOver(), testId: 'cc-start-over' } : undefined} />}
      hud={endless
        ? <Hud score={core.rows} best={best} spec={{ unit: 'rows', better: 'higher' }} />
        : <Hud score={core.score} best={free ? best : undefined} objective={`${core.launches} / ${LAUNCHES}`} />}
    >
      <div className="absolute inset-0 flex flex-col">
        <Caption text={!free && offline ? copy.solo.offline : words} />
        <Field
          key={run.runId} ref={field} core={core} launcher={colors} comfort={comfort} live={core.status === 'playing'} paused={paused} fire={fire} autoFast={autoFast}
          label={copy.field.label({ row: core.rows, clams: clamCount(core), edge: toes, pearls: core.pearls, tail: copy.field.yours })}
          onLaunch={onLaunch} onLanded={onLanded} onSettled={onSettled}
        />
      </div>
    </ArcadeShell>
  );
}
