// Three seeded splashes, one score: free, as the Daily Dip, or inside a challenge (spec 3.4).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, now, useMe, usePartner } from '@/core/sdk';
import { Button, OtterAvatar, Screen, Skeleton, cx, toast } from '@/core/ui';
import {
  ArcadeShell, Hud, LaunchNotice, ResultsScreen, getVariant, newSeed, retryRun, submitRun, useArcadeLaunch, useChallenge, useComfort, useOpenChallenges,
} from '@/kits/arcade-kit';
import type { ComfortLevel, RunContext, RunOutcome, RunResult, Seed } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { CARDS } from '../content/cards';
import { COPY, fill } from '../content/copy';
import { useGauntletSave } from '../data/useGauntletSave';
import { useSplashRecords } from '../data/useSplashRecords';
import { EASE } from '../logic/ease';
import { doneSplash, freshSave, resultOf, slotOf, totalOf, usableSave } from '../logic/gauntlet';
import type { GauntletSave } from '../logic/gauntlet';
import { GAUNTLET_SPLASHES, gauntletSeed } from '../logic/lineup';
import { DAILY_SEAL_MS, FREE_SEAL_MS } from '../logic/records';
import { GAME_ID, RULES_VERSION, VARIANT_ID } from '../logic/types';
import type { SplashScore } from '../logic/types';
import { SplashRunner } from '../ui/SplashRunner';
import { ComfortChip } from '../ui/SplashIntro';
import { BeatToneRow, HOW_TO, useSoloPause } from '../ui/frame';
import { useCountUp } from '../ui/hooks';

const LINEUP_MS = 1500;
const BETWEEN_MS = 1800;
const DAILY_WAIT_MS = 3000;
const SPEC = getVariant(GAME_ID, VARIANT_ID).score;
const FREE: RunContext = { kind: 'free' };

interface Plan { context: RunContext; seed: Seed | undefined; key: string }

/** One mount per address, so another challenge never inherits a run. */
export function Gauntlet() {
  const nav = useNav();
  return <Entry key={nav.query.toString()} />;
}

function Entry() {
  const nav = useNav();
  const launch = useArcadeLaunch(GAME_ID, RULES_VERSION);
  // Once a run is on, the launch may change under it (the last dip of a challenge is spent): the plan stays.
  const [plan, setPlan] = useState<Plan | null>(null);
  const wantsDaily = nav.query.has('daily');
  const asked: Plan | null = launch.kind === 'daily' && launch.state === 'play'
    ? { context: { kind: 'daily', raftDay: launch.daily.raftDay }, seed: launch.daily.seed, key: 'first' }
    : launch.kind === 'challenge' && launch.state === 'play' && launch.challenge
      ? { context: { kind: 'challenge', challengeId: launch.challenge.id }, seed: launch.challenge.seed, key: 'first' }
      : launch.kind === 'daily' || launch.kind === 'challenge' || wantsDaily ? null : { context: FREE, seed: undefined, key: 'first' };
  const current = plan ?? asked;
  const freeRun = useCallback(() => nav.go('/gauntlet', { replace: true }), [nav]);

  const late = !current && launch.kind === 'lobby';
  useEffect(() => {
    if (!late) return undefined;
    const timer = setTimeout(() => nav.go('/', { replace: true }), DAILY_WAIT_MS);
    return () => clearTimeout(timer);
  }, [late, nav]);

  if (current) {
    return (
      <Saved
        key={current.key} plan={current} onBegin={() => setPlan(current)}
        onRetry={(next) => {
          // A free run belongs on the plain address; from there every retry is just a new plan.
          if (next.context.kind === 'free' && nav.query.size > 0) freeRun();
          else setPlan({ ...next, key: newId() });
        }}
      />
    );
  }
  if (launch.kind === 'daily' || launch.kind === 'challenge') return <LaunchNotice launch={launch} onBack={launch.clear} onFreeRun={freeRun} />;
  return <Screen title={COPY.modes.gauntlet.title} tone="play"><Skeleton className="mt-6 h-40" /></Screen>;
}

/** Looks for a save before the first splash, and asks nobody anything if there is none. */
function Saved({ plan, onBegin, onRetry }: { plan: Plan; onBegin: () => void; onRetry: (next: { context: RunContext; seed: Seed }) => void }) {
  const nav = useNav();
  const me = useMe();
  const slot = slotOf(plan.context);
  const store = useGauntletSave(slot);
  const [begun, setBegun] = useState<GauntletSave | null>(null);
  const kept = usableSave(store.save, plan.context, plan.seed);
  // A retry starts with its own seed; only the first run on an address looks back.
  const found = plan.key === 'first' ? kept : undefined;
  const begin = useCallback((save: GauntletSave) => {
    setBegun(save);
    onBegin();
  }, [onBegin]);
  const start = useCallback(() => {
    const save = freshSave(newId(), plan.context, plan.seed ?? newSeed(), now());
    store.write(save);
    begin(save);
  }, [plan, store, begin]);

  const ask = !!found && found.done.length > 0 && found.done.length < GAUNTLET_SPLASHES;
  const ready = !begun && !store.loading && !ask;
  useEffect(() => {
    if (!ready) return;
    if (found) begin(found);
    else start();
  }, [ready, found, begin, start]);

  if (begun) return <Run key={begun.runId} first={begun} context={plan.context} onRetry={onRetry} />;
  if (!ask || !found) return <Screen title={COPY.modes.gauntlet.title} tone="play"><Skeleton className="mt-6 h-40" /></Screen>;
  const total = totalOf(found.done);
  return (
    <Screen
      title={COPY.modes.gauntlet.title} tone="play" back={() => nav.go('/', { replace: true })}
      footer={(
        <div className="flex flex-col gap-2">
          <Button block size="lg" onClick={() => begin(found)} data-testid="sd-carry-on">{COPY.gauntlet.carryOn}</Button>
          {plan.context.kind === 'free' && <Button block variant="ghost" onClick={start}>{COPY.gauntlet.startNew}</Button>}
        </div>
      )}
    >
      <div className="flex flex-col items-center gap-4 pt-10 text-center" data-testid="sd-resume">
        <OtterAvatar look={me.otter} size={132} mood="happy" />
        <h2 className="font-display text-3xl">{fill(COPY.gauntlet.resumeTitle, { i: found.done.length + 1 })}</h2>
        <p className="text-ink-2">{total > 0 ? fill(COPY.gauntlet.resumeBody, { n: total.toLocaleString() }) : COPY.gauntlet.resumeZero}</p>
        <Lineup save={found} />
      </div>
    </Screen>
  );
}

function Lineup({ save }: { save: GauntletSave }) {
  return (
    <ol className="flex w-full max-w-sm flex-col gap-2 text-left">
      {save.lineup.map((id, i) => {
        const done = save.done[i];
        return (
          <li key={id} className={cx('flex items-center gap-3 rounded-card border-2 px-4 py-3', done ? 'border-good/40 bg-good-soft' : 'border-line bg-surface shadow-card')}>
            <span className="text-3xl" aria-hidden="true">{CARDS[id].icon}</span>
            <span className="min-w-0 flex-1"><span className="block font-display text-lg leading-tight">{CARDS[id].title}</span><span className="block truncate text-sm text-ink-2">{done ? done.line : CARDS[id].verb}</span></span>
            {done && <span className="font-display text-xl nums">{done.points}</span>}
          </li>
        );
      })}
    </ol>
  );
}

type Phase = 'lineup' | 'splash' | 'between' | 'results';

function Run({ first, context, onRetry }: { first: GauntletSave; context: RunContext; onRetry: (next: { context: RunContext; seed: Seed }) => void }) {
  const nav = useNav();
  const [save, setSave] = useState(first);
  const [again, setAgain] = useState(first.again);
  const [phase, setPhase] = useState<Phase>(first.done.length >= GAUNTLET_SPLASHES ? 'results' : first.done.length > 0 ? 'splash' : 'lineup');
  const store = useGauntletSave(save.slot);
  const records = useSplashRecords();
  const challenge = useChallenge(context.kind === 'challenge' ? context.challengeId : undefined);
  const [comfort] = useComfort(GAME_ID);
  const [level, setLevel] = useState<ComfortLevel>(comfort);
  const i = save.done.length;
  const id = save.lineup[Math.min(i, GAUNTLET_SPLASHES - 1)]!;

  const pause = useSoloPause(() => setAgain((n) => n + 1));
  const { paused, clear } = pause;
  const playing = (stage: 'intro' | 'play' | 'outro'): void => {
    pause.onStage(stage);
    // Written before anything is seen: whoever comes back after a reload gets the next set of prompts.
    if (stage === 'play') store.write({ ...save, again: again + 1 });
  };

  const sealUntil = (): number | undefined => {
    if (context.kind === 'daily') return now() + DAILY_SEAL_MS;
    if (context.kind === 'challenge') return challenge?.style === 'blind' ? challenge.expiresAt : undefined;
    return now() + FREE_SEAL_MS;
  };
  const finish = (score: SplashScore, ms: number): void => {
    clear();
    const best = records.record(id, score, level, sealUntil());
    const next: GauntletSave = { ...save, done: [...save.done, doneSplash(score, ms, level, best)], again: 0 };
    store.write(next);
    setSave(next);
    setAgain(0);
    setPhase(next.done.length >= GAUNTLET_SPLASHES ? 'results' : 'between');
  };
  const go = useCallback(() => {
    setLevel(comfort);
    setPhase('splash');
  }, [comfort]);

  if (phase === 'results') return <Results save={save} context={context} fallback={level} onRetry={onRetry} onSaved={() => store.clear(save)} settle={records.settle} />;

  const total = totalOf(save.done);
  const quit = (): void => nav.go('/', { replace: true });
  return (
    <ArcadeShell
      gameId={GAME_ID} paused={paused} onPausedChange={pause.onPausedChange} onQuit={quit} howTo={HOW_TO} settings={<BeatToneRow />} wakeLock saved context={context}
      onRestart={context.kind === 'free' ? () => onRetry({ context: FREE, seed: newSeed() }) : undefined}
      hud={<Hud score={total} spec={SPEC} objective={<Pips done={i} />} />}
    >
      {phase === 'lineup' && (
        <Card hold={paused} ms={LINEUP_MS} onNext={go} label={COPY.gauntlet.begin} testid="sd-lineup">
          <h2 className="font-display text-3xl">{COPY.gauntlet.lineup}</h2>
          <Lineup save={save} />
          <ComfortChip level={comfort} />
        </Card>
      )}
      {phase === 'between' && (
        <Card hold={paused} ms={BETWEEN_MS} onNext={go} label={COPY.gauntlet.next} testid="sd-between">
          <Total total={total} from={total - save.done.at(-1)!.points} />
          <Lineup save={save} />
        </Card>
      )}
      {phase === 'splash' && (
        <SplashRunner
          key={`${i}-${again}-${level}`} id={id} seed={gauntletSeed(save.seed, i, again)} ease={EASE[level]} hold={paused} onStage={playing} onDone={finish}
          introExtra={again > 0 ? <><ComfortChip level={level} /><p className="text-sm font-bold text-ink-2">{COPY.washed}</p></> : undefined}
        />
      )}
    </ArcadeShell>
  );
}

function Pips({ done }: { done: number }) {
  return (
    <span className="flex items-center gap-1.5" data-testid="sd-pips">
      {Array.from({ length: GAUNTLET_SPLASHES }, (_, k) => <span key={k} className={cx('size-3 rounded-pill border-2', k < done ? 'border-good bg-good' : k === done ? 'border-play bg-play-soft' : 'border-line-strong')} />)}
      <span className="nums">{fill(COPY.gauntlet.of, { i: Math.min(GAUNTLET_SPLASHES, done + 1) })}</span>
    </span>
  );
}

function Total({ total, from }: { total: number; from: number }) {
  const calm = useCalmEffects();
  const n = useCountUp(total - from, 600, calm);
  return <h2 className="font-display text-4xl nums">{fill(COPY.gauntlet.running, { n: (from + n).toLocaleString() })}</h2>;
}

/** A card that moves on by itself or at a tap, and waits while paused. */
function Card({ hold, ms, onNext, label, testid, children }: { hold: boolean; ms: number; onNext: () => void; label: string; testid: string; children: React.ReactNode }) {
  const calm = useCalmEffects();
  useEffect(() => {
    if (hold) return undefined;
    const timer = setTimeout(onNext, ms);
    return () => clearTimeout(timer);
  }, [hold, ms, onNext]);
  return (
    <motion.div className="h-full" initial={{ opacity: 0, y: calm ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <div className="flex h-full flex-col items-center justify-center gap-4 p-5 text-center" data-testid={testid} role="button" tabIndex={0} aria-label={label} onClick={onNext} onKeyDown={(e) => e.key === 'Enter' && onNext()}>
        {children}
        <p className="font-bold text-tone">{label}</p>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------- results

/** Runs being saved right now, so a second mount (or a double effect) waits for the same answer. */
const saving = new Map<string, Promise<RunOutcome>>();
function submitOnce(result: RunResult): Promise<RunOutcome> {
  const key = result.runId ?? '';
  const pending = saving.get(key) ?? submitRun(result);
  saving.set(key, pending);
  return pending;
}

function Results({ save, context, fallback, onRetry, onSaved, settle }: {
  save: GauntletSave; context: RunContext; fallback: ComfortLevel; onRetry: (next: { context: RunContext; seed: Seed }) => void; onSaved: () => void;
  settle: (splashes: GauntletSave['lineup'], until: number | undefined) => void;
}) {
  const nav = useNav();
  const partner = usePartner();
  const [result] = useState(() => resultOf(save, context, fallback));
  const [outcome, setOutcome] = useState<RunOutcome>();
  const saved = useRef(onSaved);
  useEffect(() => {
    let here = true;
    sfx.play('win', { volume: 0.6 });
    submitOnce(result).then(
      (got) => {
        saved.current();
        if (here) setOutcome(got);
      },
      () => here && toast(COPY.gauntlet.offline),
    );
    return () => {
      here = false;
    };
  }, [result]);

  // A free run can turn into a sealed duel right here: then its splash bests stay sealed as long as the duel does.
  const open = useOpenChallenges({ gameId: GAME_ID });
  const duel = context.kind === 'free' ? open.find((c) => c.seed === save.seed && c.style === 'blind' && c.status === 'open') : undefined;
  const until = duel?.expiresAt;
  useEffect(() => {
    if (until !== undefined) settle(save.lineup, until);
  }, [until, settle, save.lineup]);
  const leave = (): void => {
    if (context.kind === 'free') settle(save.lineup, until);
  };

  const extra = useMemo(() => (
    <table className="w-full table-fixed border-separate border-spacing-y-1.5 text-left" data-testid="sd-gauntlet-table">
      <caption className="pb-1 text-left font-display text-lg">{COPY.gauntlet.table}</caption>
      <tbody>
        {save.done.map((d, i) => (
          <tr key={save.lineup[i]} className="bg-surface-2">
            <th scope="row" className="w-3/4 rounded-l-control py-2 pl-3 font-bold">
              <span className="flex items-center gap-2"><span aria-hidden="true" className="text-xl">{CARDS[save.lineup[i]!].icon}</span><span className="min-w-0"><span className="block truncate leading-tight">{CARDS[save.lineup[i]!].title}</span><span className="block text-xs font-semibold text-ink-2">{d.line}</span></span></span>
            </th>
            <td className="rounded-r-control pr-3 text-right align-middle"><span className="font-display text-xl nums">{d.points}</span>{d.best && <span className="block text-xs font-extrabold text-good">{COPY.gauntlet.best}</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  ), [save]);

  return (
    <ResultsScreen
      result={result} outcome={outcome} canChallenge={context.kind === 'free' && !!partner} extra={extra}
      onRetry={() => {
        leave();
        onRetry(retryRun(result));
      }}
      onExit={() => {
        leave();
        nav.go('/', { replace: true });
      }}
    />
  );
}
