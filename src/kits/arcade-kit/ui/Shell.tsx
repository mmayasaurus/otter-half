// The in-game frame (spec 3.14, 4.11): full-viewport surface, gesture blocking, pause rules, wake lock, live holding.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleHelp, LogOut, Pause, RotateCcw, Vibrate, Volume2, Waves } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { PREF, usePref } from '@/core/prefs';
import { useMySetting } from '@/core/services';
import { useSyncedCountdown } from '@/core/live';
import { Button, Card, IconButton, ListRow, SegmentedControl, Sheet, Switch, confirmDialog, cx } from '@/core/ui';
import { getGame } from '../catalog';
import { COMFORT_BLURB, copy } from '../copy';
import { useChallenge, useComfort } from '../hooks';
import { COMFORT_LEVELS, COMFORT_NAME } from '../logic/comfort';
import { controlsOf } from '../store/linkEngine';
import { holdDaily } from '../store/signal';
import type { ArcadeGameId, ArcadeShellProps, ChallengeView, HowToStep, RunContext } from '../types';
import { useCalm, useCalmSetting } from './common';
import { HoldingYourSpot } from './Holding';
import { bannerLine } from './lines';
import { resetShellMood, setShellMood } from './otterMood';

const QUICK_LEAVE_MS = 10_000;
const BEAT_MS = 500;
const FREE: RunContext = { kind: 'free' };

type Cause = 'button' | 'hidden' | 'link';

// ---------------------------------------------------------------- behaviour hooks

/** Browser gestures that would steal a game's touches; everything is put back on unmount. */
function useSurface(ref: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const block = (event: Event): void => {
      if (!(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) event.preventDefault();
    };
    const kinds = ['contextmenu', 'gesturestart', 'dblclick'];
    kinds.forEach((kind) => el.addEventListener(kind, block));
    const { body } = document;
    const before = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      kinds.forEach((kind) => el.removeEventListener(kind, block));
      body.style.overflow = before;
    };
  }, [ref]);
}

/** Keeps the screen on while `on`. Feature-detected; a refusal (low battery, no focus) is simply accepted. */
function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (!on || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return undefined;
    let live = true;
    let sentinel: WakeLockSentinel | null = null;
    const ask = (): void => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (got) => {
          if (live) sentinel = got;
          else void got.release().catch(() => undefined);
        },
        () => undefined,
      );
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', ask);
      void sentinel?.release().catch(() => undefined);
    };
  }, [on]);
}

// ---------------------------------------------------------------- strips under the HUD

/** 32 px in-game strip: whose pace, and how many dips are left. */
export function ChallengeBanner({ view }: { view: ChallengeView }) {
  return (
    <p className="flex h-8 items-center justify-center gap-2 truncate bg-play-soft px-3 text-sm font-bold nums" data-testid="ak-banner">
      <span aria-hidden="true">🐚</span>
      <span className="truncate">{bannerLine(view)}</span>
    </p>
  );
}

function DailyTag() {
  return <p className="flex h-8 items-center justify-center bg-play-soft px-3 text-sm font-bold" data-testid="ak-banner">{copy.daily.tag}</p>;
}

function ContextStrip({ context }: { context: RunContext }) {
  const view = useChallenge(context.kind === 'challenge' ? context.challengeId : undefined);
  // The strip shows the state the run started in: the reveal must not leak into a run that is still going.
  if (context.kind === 'daily') return <DailyTag />;
  return view ? <ChallengeBanner view={view} /> : null;
}

// ---------------------------------------------------------------- shared how-to list

export function HowToList({ steps }: { steps: readonly HowToStep[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-3">
          <span aria-hidden="true" className="flex size-8 flex-none items-center justify-center rounded-pill bg-tone-soft font-display text-tone nums">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{step.title}</p>
            <p className="text-ink-2">{step.body}</p>
            {step.art && <div className="mt-2">{step.art}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---------------------------------------------------------------- pause sheet

function ComfortRow({ gameId, locked, atOnce }: { gameId: ArcadeGameId; locked: boolean; atOnce: boolean }) {
  const [level, setLevel] = useComfort(gameId);
  return (
    <div className="px-4 py-3">
      <p className="mb-1.5 flex items-center gap-2 font-bold"><Waves size={20} className="text-tone" aria-hidden="true" />{copy.shell.comfort}</p>
      <SegmentedControl
        label={copy.shell.comfort} value={level} onChange={setLevel}
        options={COMFORT_LEVELS.map((l) => ({ value: l, label: COMFORT_NAME[l], disabled: locked }))}
      />
      <p className="mt-1.5 text-sm text-ink-2" data-testid="ak-comfort-note">
        {locked ? copy.shell.comfortLocked : atOnce ? COMFORT_BLURB[level] : `${COMFORT_BLURB[level]} ${copy.shell.comfortNext}`}
      </p>
    </div>
  );
}

interface PauseSheetProps {
  open: boolean;
  gameId: ArcadeGameId;
  howTo: HowToStep[];
  settings?: ReactNode;
  sealed: boolean;
  saved: boolean;
  onResume: () => void;
  onRestart?: () => void;
  onLeave: () => void;
}

function PauseSheet({ open, gameId, howTo, settings, sealed, saved, onResume, onRestart, onLeave }: PauseSheetProps) {
  const [page, setPage] = useState<'menu' | 'how'>('menu');
  const [sound, setSound] = usePref<boolean>(PREF.sound, true);
  const [buzz, setBuzz] = usePref<boolean>(PREF.haptics, true);
  const [calm, setCalm] = useCalmSetting();
  useEffect(() => {
    if (!open) setPage('menu');
  }, [open]);
  const how = page === 'how';
  return (
    <Sheet
      open={open} onClose={onResume} tone="play" title={how ? copy.shell.how : copy.shell.paused}
      description={how ? undefined : getGame(gameId).title}
      footer={how
        ? <Button block variant="secondary" onClick={() => setPage('menu')}>{copy.results.back}</Button>
        : <Button block size="lg" onClick={onResume} data-testid="ak-resume">{copy.shell.resume}</Button>}
    >
      {how ? <HowToList steps={howTo} /> : (
        <div className="flex flex-col gap-3">
          <Card variant="outline" padded={false}>
            <div className="px-4 py-1"><Switch label={copy.shell.sound} leading={<Volume2 size={20} />} value={sound} onChange={setSound} /></div>
            <div className="px-4 py-1"><Switch label={copy.shell.haptics} leading={<Vibrate size={20} />} value={buzz} onChange={setBuzz} /></div>
            <div className="px-4 py-1"><Switch label={copy.shell.calm} description={copy.shell.calmHint} leading={<Waves size={20} />} value={calm} onChange={setCalm} /></div>
          </Card>
          <Card variant="outline" padded={false}><ComfortRow gameId={gameId} locked={sealed} atOnce={saved} /></Card>
          {settings && <Card variant="outline">{settings}</Card>}
          <Card variant="outline" padded={false}>
            <ListRow leading={<CircleHelp size={20} />} title={copy.shell.how} onClick={() => setPage('how')} chevron />
            {onRestart && <ListRow leading={<RotateCcw size={20} />} title={copy.shell.again} onClick={onRestart} />}
            <ListRow leading={<LogOut size={20} />} title={copy.shell.leave} onClick={onLeave} />
          </Card>
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- counts

/** Big numbers over the board. `label` is null when nothing is counting. */
export function BigCount({ label, caption }: { label: string | null; caption?: string }) {
  const calm = useCalm();
  return (
    <AnimatePresence>
      {label !== null && (
        <motion.div
          className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-scrim"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
          data-testid="ak-count"
        >
          {caption && <p className="mb-2 rounded-pill bg-surface px-3 py-1 text-sm font-bold">{caption}</p>}
          <motion.p
            key={label} aria-live="assertive"
            className="flex min-h-28 min-w-28 items-center justify-center rounded-pill bg-surface px-6 font-display text-6xl text-tone shadow-pop nums"
            initial={calm ? { opacity: 0 } : { scale: 0.6 }} animate={calm ? { opacity: 1 } : { scale: 1 }}
            transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 20 }}
          >
            {label}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The shared three, two, one: same tick on both phones. */
export function SyncedCount({ startAt, caption }: { startAt: number | undefined; caption?: string }) {
  const count = useSyncedCountdown(startAt, { goLabel: copy.live.go });
  const label = count && !count.done ? count.label : null;
  const spoken = useRef<string | null>(null);
  useEffect(() => {
    if (label === null || spoken.current === label) return;
    spoken.current = label;
    if (label === copy.live.go) {
      sfx.play('success', { volume: 0.7 });
      haptics.medium();
    } else sfx.play('tick');
  }, [label]);
  return <BigCount label={label} caption={caption} />;
}

// ---------------------------------------------------------------- the shell

/** The in-game frame. It never un-pauses by itself, except when a live round goes again on the shared clock. */
export function ArcadeShell({
  gameId, hud, paused, onPausedChange, onQuit, howTo, settings, wakeLock = false, context = FREE, link,
  resumeCountdown = false, saved = false, onRestart, onContinueSolo, onSaveForLater, children,
}: ArcadeShellProps) {
  const surface = useRef<HTMLDivElement>(null);
  const [leftHanded] = useMySetting<boolean>('arcade.leftHanded', false);
  const [beat, setBeat] = useState<number | null>(null);
  const cause = useRef<Cause>('button');
  const played = useRef({ total: 0, since: 0 });
  const setPaused = useRef(onPausedChange);
  const pausedRef = useRef(paused);
  useEffect(() => {
    setPaused.current = onPausedChange;
    pausedRef.current = paused;
  });

  const liveStatus = link?.solo ? undefined : link?.status;
  const held = liveStatus === 'partner-away' || liveStatus === 'countdown';
  const controls = controlsOf(link);
  // "Keep going" during a hold puts the sheet away without starting the board.
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!held) setClosed(false);
  }, [held]);

  useSurface(surface);
  useWakeLock(wakeLock && !paused);
  useEffect(() => resetShellMood, []);
  useEffect(() => setShellMood(paused || liveStatus === 'partner-away' ? 'sleepy' : 'calm'), [paused, liveStatus]);

  const raftDay = context.kind === 'daily' ? context.raftDay : undefined;
  useEffect(() => (raftDay ? holdDaily(raftDay) : undefined), [raftDay]);

  // Play time without pauses: a run left in its first ten seconds needs no question.
  useEffect(() => {
    const clock = played.current;
    if (paused) return undefined;
    clock.since = performance.now();
    return () => {
      clock.total += performance.now() - clock.since;
    };
  }, [paused]);

  const pause = useCallback((why: Cause) => {
    // A button pause outranks the others: only the player's own tap ends it.
    if (!(cause.current === 'button' && pausedRef.current)) cause.current = why;
    setBeat(null);
    if (!pausedRef.current) setPaused.current(true);
  }, []);
  useEffect(() => {
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') pause('hidden');
    };
    const gone = (): void => pause('hidden');
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', gone);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', gone);
    };
  }, [pause]);

  // Live rounds: still while anybody is missing or the count is running, and off together on the shared start.
  const wasHeld = useRef(false);
  useEffect(() => {
    if (held) {
      wasHeld.current = true;
      pause('link');
    } else if (wasHeld.current) {
      wasHeld.current = false;
      if ((liveStatus === 'playing' || link?.solo) && cause.current !== 'button') setPaused.current(false);
    }
  }, [held, liveStatus, link?.solo, pause]);

  const statusBefore = useRef(liveStatus);
  useEffect(() => {
    if (statusBefore.current === 'partner-away' && liveStatus === 'countdown') sfx.play('notify', { volume: 0.6 }); // they are back
    statusBefore.current = liveStatus;
  }, [liveStatus]);

  // Three beats before a paused run moves again.
  useEffect(() => {
    if (beat === null) return undefined;
    sfx.play('tick');
    const timer = setTimeout(() => {
      if (beat > 1) setBeat(beat - 1);
      else {
        setBeat(null);
        setPaused.current(false);
      }
    }, BEAT_MS);
    return () => clearTimeout(timer);
  }, [beat]);

  const resume = (): void => {
    if (held) {
      cause.current = 'link'; // the shared start takes over from here
      setClosed(true);
    } else if (resumeCountdown) setBeat(3);
    else onPausedChange(false);
  };

  const sealed = context.kind !== 'free';
  const inLiveRound = !!link && !link.solo;
  const leave = async (): Promise<void> => {
    const elapsed = played.current.total + (paused ? 0 : performance.now() - played.current.since);
    if (inLiveRound || (!saved && (sealed || elapsed >= QUICK_LEAVE_MS))) {
      const ok = await confirmDialog({
        title: inLiveRound ? copy.shell.leaveLiveTitle : copy.shell.leaveTitle,
        body: inLiveRound ? copy.shell.leaveLive : sealed ? copy.shell.leaveSealed : copy.shell.leaveFree,
        confirmLabel: copy.shell.leave, cancelLabel: copy.shell.stay,
      });
      if (!ok) return;
    }
    link?.leave();
    onQuit();
  };

  const away = liveStatus === 'partner-away';
  const sheetOpen = paused && beat === null && !away && !(held && (cause.current !== 'button' || closed));

  return (
    <div
      ref={surface} data-tone="play" data-testid="ak-shell" data-paused={paused ? 'true' : 'false'}
      className="fixed inset-0 z-40 flex h-dvh touch-none select-none flex-col overscroll-none bg-bg pt-safe text-ink"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}
    >
      <div className={cx('flex h-12 flex-none items-center gap-1 px-safe', leftHanded && 'flex-row-reverse')}>
        <IconButton label={copy.shell.pause} icon={Pause} className="mx-1" onClick={() => pause('button')} data-testid="ak-pause" />
        <div className="min-w-0 flex-1 px-2" data-keep-clear>{hud}</div>
      </div>
      {sealed && !inLiveRound && <ContextStrip context={context} />}
      <div className="relative min-h-0 flex-1 pb-safe pl-safe pr-safe">
        {children}
        {beat !== null && <BigCount label={String(beat)} />}
        {liveStatus === 'countdown' && <SyncedCount startAt={link?.startAt} />}
        {away && (
          <HoldingYourSpot
            status="partner-away" awayReason={link?.awayReason} finished={controls?.finished} soloRuns={controls?.soloRuns}
            onKeepWaiting={() => {
              if (link?.awayReason === 'round-void') controls?.backToLobby();
            }}
            onContinueSolo={() => {
              const done = controls?.finished;
              controls?.continueSolo();
              if (!done) onContinueSolo?.();
            }}
            onSaveForLater={() => {
              controls?.saveForLater();
              (onSaveForLater ?? onQuit)();
            }}
          />
        )}
      </div>
      <PauseSheet
        open={sheetOpen} gameId={gameId} howTo={howTo} settings={settings} sealed={sealed} saved={saved}
        onResume={resume} onLeave={() => void leave()}
        onRestart={onRestart && !sealed && !inLiveRound ? onRestart : undefined}
      />
    </div>
  );
}
