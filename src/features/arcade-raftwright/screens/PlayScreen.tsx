// Endless and Deck of 20: a free run, today's dip or a challenge, depending on the link that opened it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMe, newId, now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Skeleton, confirmDialog, toast } from '@/core/ui';
import { ArcadeShell, Hud, LaunchNotice, ResultsScreen, newSeed, retryRun, submitRun, useArcadeLaunch, useBests, useComfort } from '@/kits/arcade-kit';
import type { ArcadeLaunch, RunContext, RunOutcome } from '@/kits/arcade-kit';
import { copy, line } from '../content';
import { GAME_ID, bankSection, checkMilestones, saveRun, slotFor, tidyRuns, useSavedRun, type Slot } from '../data/store';
import { unpackBoard } from '../logic/deck';
import { hasOpenLash } from '../logic/fleet';
import { RULES_VERSION } from '../logic/rules';
import { closeRun, isOtherState, laySolo, openRun, resultOf, takeBack, turnBundle } from '../logic/runs';
import type { RunDoc, Variant } from '../logic/types';
import { HOW_TO_STEPS } from '../view/art';
import { EndBanner } from '../view/EndBanner';
import { Playfield, type PlayfieldHandle } from '../view/Playfield';
import { Pill, PlaySettings, useOffline } from '../view/bits';

interface Assignment {
  context: RunContext;
  seed?: number;
}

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

export function PlayScreen({ variant }: { variant: Variant }) {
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

  // A challenge set on the other variant belongs on the other board.
  const other = launch.kind === 'challenge' && launch.challenge?.gameId === GAME_ID && launch.challenge.variantId !== variant
    ? launch.challenge : undefined;
  useEffect(() => {
    if (other) nav.go(`/play/${other.variantId}?challenge=${other.id}`, { replace: true });
  }, [other, nav]);

  const playFree = useCallback((seed?: number) => {
    setFreeSeed(seed);
    nav.go(`/play/${variant}`, { replace: true });
  }, [nav, variant]);

  if (!me || other || (dipPending && held?.for !== wanted) || (launch.kind === 'challenge' && launch.state === 'loading' && !run)) return <DeckSkeleton />;
  if (!run) return <LaunchNotice launch={launch} onBack={() => nav.go('/', { replace: true })} onFreeRun={playFree} />;
  const seed = run.context.kind === 'free' ? freeSeed : run.seed;
  return (
    <Board
      key={`${slotFor(variant, run.context)}.${freeSeed ?? ''}`} me={me} variant={variant} context={run.context} seed={seed}
      onFree={() => playFree()}
    />
  );
}

export function DeckSkeleton() {
  return (
    <div className="fixed inset-0 z-40 flex flex-col gap-3 bg-bg p-3 pt-safe-4" role="status" aria-label="Loading the deck">
      <Skeleton height={36} />
      <div className="flex min-h-0 flex-1 items-center justify-center"><Skeleton variant="card" className="aspect-[7/9] max-h-full w-4/5" height="auto" /></div>
      <Skeleton height={36} />
      <div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={92} />)}</div>
    </div>
  );
}

interface BoardProps {
  me: Member;
  variant: Variant;
  context: RunContext;
  seed?: number;
  onFree: () => void;
}

/**
 * Waits for the saved run, then hands it to the game. The cached copy can be a move behind the server's (the app was
 * closed right after a placement, or I played on another phone): the newer deck takes over until this one is touched.
 */
function Board(props: BoardProps) {
  const slot = slotFor(props.variant, props.context);
  const saved = useSavedRun(slot);
  const [first, setFirst] = useState<{ run: RunDoc | undefined; n: number } | null>(null);
  if (!first && !saved.loading) setFirst({ run: saved.run, n: 0 });
  const reopen = useCallback((run: RunDoc) => setFirst((f) => ({ run, n: (f?.n ?? 0) + 1 })), []);
  return first ? <Game key={first.n} {...props} slot={slot} saved={first.run} latest={saved.run} onNewer={reopen} /> : <DeckSkeleton />;
}

interface GameProps extends BoardProps {
  slot: Slot;
  /** The run to open. */
  saved: RunDoc | undefined;
  /** The stored run as it is now. */
  latest: RunDoc | undefined;
  onNewer: (run: RunDoc) => void;
}

function Game({ me, variant, context, seed, onFree, slot, saved, latest, onNewer }: GameProps) {
  const nav = useNav();
  const [comfort] = useComfort(GAME_ID);
  const best = useBests(GAME_ID, variant).mine?.score;
  const offline = useOffline();
  const [opened] = useState(() => openRun(saved, { variant, context, comfort, seed }, { seed: newSeed(), runId: newId(), at: now() }));
  const [run, setRun] = useState(opened.run);
  const current = useRef(run);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState<{ run: RunDoc; outcome?: RunOutcome } | null>(null);
  const field = useRef<PlayfieldHandle>(null);
  const clock = useRef(performance.now());

  const touched = useRef(false);
  const commit = useCallback((next: RunDoc): void => {
    touched.current = true;
    current.current = next;
    setRun(next);
    saveRun(me.id, slot, next);
  }, [me.id, slot]);

  useEffect(() => {
    // Newer means: neither what was opened nor what this game has written itself.
    if (!touched.current && latest && isOtherState(latest, current.current) && (!saved || isOtherState(latest, saved))) onNewer(latest);
  }, [latest, saved, onNewer]);

  const cheerFleet = useCallback(() => checkMilestones((n) => toast(copy.fleet.milestoneToast(n), { icon: '🛶', tone: 'good', key: 'rw-fleet' })), []);

  const count = useCallback((over: RunDoc): void => {
    setDone({ run: over });
    submitRun(resultOf(over, copy.results)).then(
      (outcome) => {
        setDone((d) => (d?.run.runId === over.runId ? { ...d, outcome } : d));
        saveRun(me.id, slot, { ...over, submitted: true });
      },
      (error: unknown) => {
        console.warn('[raftwright] the run could not be counted', error);
        toast(copy.play.notCounted, { tone: 'warn' });
      },
    );
    cheerFleet();
  }, [me.id, slot, cheerFleet]);

  // Once per opening: save a brand-new run so a reload finds it, or finish counting one that was cut off.
  const began = useRef(false);
  useEffect(() => {
    if (began.current) return;
    began.current = true;
    if (opened.outdated) toast(copy.play.updated, { key: 'rw-updated' });
    if (opened.state === 'count') count(opened.run);
    else if (opened.run !== saved) saveRun(me.id, slot, opened.run);
    tidyRuns(me.id);
  }, [opened, saved, count, me.id, slot]);

  useEffect(() => {
    if (!paused) clock.current = performance.now();
  }, [paused]);

  const begin = (): void => {
    const next = openRun(undefined, { variant, context, comfort, fresh: true, seed: context.kind === 'free' ? undefined : seed }, { seed: newSeed(), runId: newId(), at: now() });
    clock.current = performance.now();
    commit(next.run);
    setDone(null);
    setPaused(false);
  };

  const retry = (): void => {
    if (context.kind === 'free' || retryRun(resultOf(run, copy.results)).context.kind === 'challenge') begin();
    else onFree();
  };

  const onPlace = (at: number, col: number, row: number): void => {
    const before = current.current;
    const t = performance.now();
    const { run: next, info } = laySolo(before, at, col, row, t - clock.current);
    clock.current = t;
    commit(next);
    field.current?.land({
      before: unpackBoard(before.core.board), code: info.code, col, row, cells: info.cells, rows: info.rows, cols: info.cols,
      points: info.points, lash: info.lash, clearSailing: info.clearSailing, chain: info.chain, swapped: info.swapped, drop: false,
    });
    if (info.lash) bankSection(me.id, 1);
  };

  const undo = (): void => {
    const back = takeBack(current.current);
    if (!back) return;
    if (back.lashed) bankSection(me.id, -1);
    clock.current = performance.now();
    commit(back.run);
  };

  const leave = (): void => {
    if (context.kind !== 'free') toast(context.kind === 'daily' ? copy.play.keptToday : copy.play.kept);
    nav.go('/', { replace: true });
  };

  const startOver = async (): Promise<void> => {
    if (current.current.core.score > 0) {
      const ok = await confirmDialog({
        title: copy.settings.startOverTitle, body: copy.settings.startOverBody(current.current.core.score),
        confirmLabel: copy.settings.startOverYes, cancelLabel: copy.settings.startOverNo,
      });
      if (!ok) return;
    }
    begin();
  };

  if (done) {
    return <ResultsScreen key={done.run.runId} result={resultOf(done.run, copy.results)} outcome={done.outcome} onRetry={retry} onExit={() => nav.go('/', { replace: true })} />;
  }

  const { core } = run;
  const ended = core.status === 'stuck' || core.status === 'complete';
  const free = context.kind === 'free';
  return (
    <ArcadeShell
      saved gameId={GAME_ID} context={context} paused={paused} onPausedChange={setPaused} onQuit={leave} howTo={HOW_TO_STEPS}
      settings={<PlaySettings note={free ? copy.settings.comfortNote : undefined} danger={free ? { label: copy.settings.startOver, onClick: () => void startOver() } : undefined} />}
      hud={(
        <Hud
          score={core.score} best={free ? best : undefined}
          objective={(
            <span className="flex items-center gap-1.5 overflow-hidden">
              <Pill testId="rw-count"><span aria-label={core.limit === null ? copy.play.laid(core.placed) : undefined}>{core.limit === null ? `🪵 ${core.placed}` : `${core.placed} / ${core.limit}`}</span></Pill>
              {core.chain > 0 && <Pill tone="live" testId="rw-chain">{copy.play.chain(core.chain)}</Pill>}
              {core.lashes > 0 && <Pill testId="rw-lashes"><span aria-label={copy.play.sections(core.lashes)}>⛵ {core.lashes}</span></Pill>}
            </span>
          )}
        />
      )}
    >
      <Playfield
        key={run.runId} ref={field} core={core} codes={core.tray.map((s) => s?.code ?? null)} mine={[0, 1, 2, 3]} live={core.status === 'playing' && !paused}
        onPlace={onPlace} onTurn={(at) => commit(turnBundle(current.current, at))} onBlocked={() => undefined}
        onPick={() => {
          const before = current.current;
          if (!before.undo) return;
          commit({ ...before, undo: null });
          if (hasOpenLash(before)) cheerFleet(); // that section can no longer be taken back
        }}
        onUndo={run.undo && !ended ? undo : undefined}
        middle={!free && offline ? <p className="flex-none px-3 py-1 text-center text-xs font-bold text-ink-2" role="status">{copy.play.offline}</p> : undefined}
        banner={ended ? (
          <EndBanner
            title={line(core.status === 'complete' ? 'complete' : 'full', core.seed, core.placed)} score={core.score}
            action={copy.play.seeHow} onUndo={run.undo ? undo : undefined}
            onAction={() => {
              const over = closeRun(current.current);
              commit(over);
              count(over);
            }}
          />
        ) : undefined}
      />
    </ArcadeShell>
  );
}
