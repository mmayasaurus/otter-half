// BreathPacer: the swell you breathe with. The engine (./engine) decides everything about time; this file
// ticks it once per frame, writes the moving parts through refs, fires cues and owns the controls.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, SlidersHorizontal } from 'lucide-react';
import { Button, IconButton, Sheet, Slider, Switch } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { PACER_COPY, SCENE_TEXT, closingLine, phaseWords, timeLeftLabel } from '../copy';
import { calmCue } from '../cue';
import { useBreathPrefs } from '../prefs';
import { SafetyNote } from '../SafetyNote';
import { clearCheckpoint, saveCheckpoint } from '../session/checkpoint';
import { CHECKPOINT_EVERY_MS } from '../session/core';
import { DEFAULT_COUNT_AFTER_SEC } from '../session/math';
import { useWakeLock } from '../session/useWakeLock';
import { useTapGuard } from '../tap';
import type { BreathCues, BreathPacerProps, BreathPhaseKind, CalmCueKind, PaceOpts } from '../types';
import { BasisChip } from './BasisChip';
import { hasHolds } from './clock';
import { createDuetEngine, createSoloEngine, type PacerEngine, type PacerTick, type PacerView } from './engine';
import { createBreathStore, useFloaters } from './floaters';
import { isFreshPhase, quantiseBreath, smoothLungs, type Pace } from './machine';
import { RIPPLE_AMP, gaugeLevel, scrollToShow } from './scene-math';
import { SwellScene, type SwellHandle } from './SwellScene';

const PROGRESS_EVERY_MS = 250;
/** Begin, Pause and Resume share one spot: the second half of a double tap presses nothing. */
const TAP_GUARD_MS = 500;
const CUE_FOR: Record<BreathPhaseKind, CalmCueKind> = { in: 'in', 'top-up': 'top-up', hold: 'hold', out: 'out', rest: 'hold' };

/** The few facts React renders from. Changes only on a phase, a state change or a new countdown number. */
interface Shown {
  view: PacerView;
  kind: BreathPhaseKind;
  phaseKey: string;
  count: number;
  started: boolean;
  pace: Pace;
  timeLeft: string;
  completed: boolean;
}

function show(t: PacerTick): Shown {
  return {
    view: t.view,
    kind: t.frame.phase.kind,
    phaseKey: `${t.frame.cycle}:${t.frame.index}`,
    count: t.count,
    started: t.started,
    pace: t.pace,
    timeLeft: timeLeftLabel(t.totalMs - t.clockMs),
    completed: t.view === 'done' && t.frame.ended,
  };
}

function sameShown(a: Shown, b: Shown): boolean {
  return (
    a.view === b.view && a.phaseKey === b.phaseKey && a.kind === b.kind && a.count === b.count && a.started === b.started &&
    a.pace.gentler === b.pace.gentler && a.pace.skipHolds === b.pace.skipHolds && a.timeLeft === b.timeLeft && a.completed === b.completed
  );
}

/** Has the person touched the page yet? Until then phones refuse to make any sound. */
function audioUnlocked(): boolean {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return activation ? activation.hasBeenActive : false;
}

/** A different pattern or a different shared start is a different session: it gets a fresh pacer. */
export function BreathPacer(props: BreathPacerProps) {
  return <Pacer key={`${props.pattern.id}|${props.startAt ?? 'here'}`} {...props} />;
}

function Pacer(props: BreathPacerProps) {
  const { pattern, seconds, startAt, controls = 'full', keepAwake = true } = props;
  const live = startAt !== undefined;
  const autoBegin = controls === 'none' && !live;
  const reduced = useReducedMotion();
  const [prefs, setPrefs] = useBreathPrefs();
  const cues = props.cues ?? prefs.cues;

  const latest = useRef(props);
  latest.current = props;
  const cuesRef = useRef(cues);
  cuesRef.current = cues;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const volumeRef = useRef(prefs.cueVolume);
  volumeRef.current = prefs.cueVolume;

  const makeEngine = useCallback((): PacerEngine => {
    const p = latest.current;
    const base = {
      pattern: p.pattern,
      seconds: p.seconds,
      pace: { gentler: p.gentler, skipHolds: p.skipHolds },
      countAfterSec: p.countAfterSec ?? DEFAULT_COUNT_AFTER_SEC,
    };
    return p.startAt === undefined
      ? createSoloEngine({ ...base, duet: (p.otters?.length ?? 1) > 1 })
      : createDuetEngine({ ...base, duet: true, startAt: p.startAt, mountedAt: now() });
  }, []);

  const engineRef = useRef<PacerEngine | null>(null);
  if (engineRef.current === null) engineRef.current = makeEngine();

  const [shown, setShown] = useState<Shown>(() => show((engineRef.current as PacerEngine).tick(now())));
  const shownRef = useRef(shown);
  const [wiggle, setWiggle] = useState(0);
  const [soundWaiting, setSoundWaiting] = useState(() => autoBegin || (live && !audioUnlocked()));
  const soundWaitingRef = useRef(soundWaiting);
  soundWaitingRef.current = soundWaiting;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [late] = useState(() => startAt !== undefined && now() > startAt);
  const [breath] = useState(() => createBreathStore(0));

  const swell = useRef<SwellHandle>(null);
  const sessionFill = useRef<HTMLDivElement>(null);
  const phaseFill = useRef<HTMLDivElement>(null);
  const gaugeFill = useRef<HTMLDivElement>(null);
  const secondsText = useRef<HTMLSpanElement>(null);
  const lungs = useRef(0);
  const amp = useRef(RIPPLE_AMP);
  const firedKey = useRef('');
  const lastProgressAt = useRef(-Infinity);
  const lastCheckpointAt = useRef(-Infinity);
  const reported = useRef(false);

  // ---- reporting --------------------------------------------------------------------------------

  const checkpoint = useCallback(() => {
    const key = latest.current.resumeKey;
    if (!key || reported.current) return;
    const t = now();
    const rec = (engineRef.current as PacerEngine).record(t);
    if (!rec) return;
    lastCheckpointAt.current = t;
    saveCheckpoint(key, rec, latest.current.countAfterSec ?? DEFAULT_COUNT_AFTER_SEC, t);
  }, []);

  const report = useCallback(() => {
    if (reported.current) return;
    reported.current = true;
    const { resumeKey, onDone } = latest.current;
    if (resumeKey) clearCheckpoint(resumeKey);
    onDone((engineRef.current as PacerEngine).summary(now()));
  }, []);

  // ---- one step of time -------------------------------------------------------------------------

  const step = useCallback(() => {
    const engine = engineRef.current as PacerEngine;
    const t = now();
    const tick = engine.tick(t);
    const { frame, view } = tick;
    const still = reducedRef.current;
    const breathing = view === 'breathing';

    // Follow the breath closely; settle more slowly when a pause or the end lets the water down.
    const target = breathing ? frame.lungs : 0;
    lungs.current = breathing ? smoothLungs(lungs.current, target) : lungs.current + (target - lungs.current) * 0.07;
    amp.current += ((view === 'done' ? 0 : RIPPLE_AMP) - amp.current) * 0.03;
    swell.current?.draw(still ? { lungs: 0.5, tSec: 0, amp: view === 'done' ? 0 : RIPPLE_AMP } : { lungs: lungs.current, tSec: t / 1000 % 6283, amp: amp.current });
    breath.set(still ? 0.5 : quantiseBreath(lungs.current));

    if (sessionFill.current) sessionFill.current.style.transform = `scaleX(${tick.totalMs > 0 ? tick.clockMs / tick.totalMs : 0})`;
    if (phaseFill.current) phaseFill.current.style.transform = `scaleX(${breathing ? frame.progress : 0})`;
    if (gaugeFill.current) {
      gaugeFill.current.style.transform = `scaleX(${breathing ? gaugeLevel(frame, latest.current.pattern.phases.some((p) => p.kind === 'top-up')) : 0})`;
    }
    if (secondsText.current) {
      const text = breathing ? String(Math.ceil(frame.phaseRemainingMs / 1000)) : '';
      if (secondsText.current.textContent !== text) secondsText.current.textContent = text;
    }

    const next = show(tick);
    const before = shownRef.current;
    if (!sameShown(before, next)) {
      shownRef.current = next;
      setShown(next);
    }

    if (breathing) {
      if (next.phaseKey !== firedKey.current) {
        firedKey.current = next.phaseKey;
        if (isFreshPhase(frame)) {
          const c = cuesRef.current;
          calmCue(CUE_FOR[frame.phase.kind], { sound: c.sound && !soundWaitingRef.current, haptics: c.haptics, volume: volumeRef.current });
          if (frame.phase.kind === 'top-up') setWiggle((n) => n + 1);
        }
      }
      if (t - lastProgressAt.current >= PROGRESS_EVERY_MS) {
        lastProgressAt.current = t;
        latest.current.onProgress?.({ ...frame, elapsedSec: Math.floor(tick.breathedMs / 1000) });
      }
      if (t - lastCheckpointAt.current >= CHECKPOINT_EVERY_MS) checkpoint();
    } else {
      firedKey.current = '';
    }

    if (view === 'done' && !reported.current) {
      // Opened after the shared end: nothing happened here, so nothing chimes.
      if (tick.breathedMs > 0) {
        const c = cuesRef.current;
        calmCue('done', { sound: c.sound && !soundWaitingRef.current, haptics: c.haptics, volume: volumeRef.current });
      }
      report();
    }
  }, [breath, checkpoint, report]);

  // ---- loop, page lifecycle, unmount ------------------------------------------------------------

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const current = () => engineRef.current as PacerEngine;
    if (autoBegin) current().begin(now());
    let raf = 0;
    const loop = () => {
      step();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Frames stop while the page is hidden; a slow timer still notices the end of a live duet.
    const slow = setInterval(step, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (!current().live) current().pause(now());
        checkpoint();
      }
      step();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', checkpoint);
    return () => {
      mounted.current = false;
      cancelAnimationFrame(raf);
      clearInterval(slow);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', checkpoint);
      // Leaving still reports what was done. Skipped when React StrictMode mounts the same pacer again.
      const leftAt = now();
      queueMicrotask(() => {
        const engine = current();
        if (mounted.current || reported.current || !engine.underWay()) return;
        if (engine.live && engine.tick(leftAt).view !== 'breathing') return;
        engine.finish(leftAt);
        report();
      });
    };
  }, [autoBegin, checkpoint, report, step]);

  // ---- props that may change while the pacer is up ----------------------------------------------

  const { gentler, skipHolds } = props;
  const firstProps = useRef(true);
  useEffect(() => {
    if (firstProps.current) {
      firstProps.current = false;
      return;
    }
    const engine = engineRef.current as PacerEngine;
    if (engine.live) return;
    engine.setPace({ gentler: gentler === true, skipHolds: skipHolds === true }, now());
    step();
  }, [gentler, skipHolds, step]);

  const firstSeconds = useRef(seconds);
  useEffect(() => {
    if (firstSeconds.current === seconds) return;
    firstSeconds.current = seconds;
    // A new length only matters before the first breath; a running session keeps the length it began with.
    if (shownRef.current.view === 'ready') {
      const pace = shownRef.current.pace;
      engineRef.current = makeEngine();
      engineRef.current.setPace(pace, now());
      step();
    }
  }, [seconds, makeEngine, step]);

  // ---- sound unlock -----------------------------------------------------------------------------

  useEffect(() => {
    if (!soundWaiting) return;
    // "Tap anywhere" means anywhere, also on something that keeps its taps to itself.
    const unlock = () => setSoundWaiting(false);
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, [soundWaiting]);

  useWakeLock(keepAwake && (shown.view === 'breathing' || shown.view === 'lead-in' || shown.view === 'waiting'));

  // ---- actions ----------------------------------------------------------------------------------

  const act = (fn: (e: PacerEngine, t: number) => void) => () => {
    fn(engineRef.current as PacerEngine, now());
    step();
    checkpoint();
  };
  const guard = useTapGuard(TAP_GUARD_MS);
  /** The main button turns into another one under the thumb. Hiding the page still pauses at once. */
  const swap = (fn: () => void) => () => {
    if (guard.closed()) return;
    guard.arm();
    fn();
  };
  const begin = swap(act((e, t) => e.begin(t)));
  const pause = swap(act((e, t) => e.pause(t)));
  const resume = swap(act((e, t) => e.resume(t)));
  const finish = act((e, t) => e.finish(t));

  const setPace = (patch: PaceOpts) => {
    const engine = engineRef.current as PacerEngine;
    if (!engine.setPace(patch, now())) return;
    step();
    // A pattern without holds cannot say anything about them: hand back the caller's own choice untouched, so
    // saving the pace here never forgets a "No holds" picked for another pattern.
    const { pattern: p, skipHolds: asked, onPaceChange } = latest.current;
    const next = shownRef.current.pace;
    onPaceChange?.({ gentler: next.gentler, skipHolds: hasHolds(p) ? next.skipHolds : asked === true });
  };
  const setCues = (patch: Partial<BreathCues>) => {
    const next = { ...cuesRef.current, ...patch };
    if (props.cues === undefined) setPrefs({ cues: next });
    props.onCuesChange?.(next);
  };

  // ---- view -------------------------------------------------------------------------------------

  const { view } = shown;
  const two = (props.otters?.length ?? 1) > 1;
  const echoing = two && (props.echo?.length ?? 0) > 0;
  const floaters = useFloaters(props.otters, props.echo, breath, {
    pose: view === 'paused' ? 'sleep-kelp' : 'breathe',
    face: view === 'done' ? 'content' : 'calm',
    wiggle,
    late,
  });
  const fx = view === 'done' ? 'done' : view === 'breathing' && (shown.kind === 'hold' || shown.kind === 'rest') ? shown.kind : undefined;
  const sceneText =
    view === 'paused' ? SCENE_TEXT.paused : view === 'done' ? SCENE_TEXT.done : echoing ? SCENE_TEXT.echo : two ? SCENE_TEXT.duet : SCENE_TEXT.solo;
  const closing = useMemo(
    () => closingLine(live && shown.completed ? 'duet' : shown.completed ? 'full' : 'early', startAt ?? `${pattern.id}:${seconds}:${soloSeed()}`),
    [live, shown.completed, startAt, pattern.id, seconds],
  );
  // In a box too low for scene and words together, the words win, unless the person has scrolled it themselves.
  const viewRef = useRef<HTMLDivElement>(null);
  const scrolledTo = useRef(0);
  const showWords = useCallback(() => {
    const box = viewRef.current;
    const line = box?.querySelector('[data-words]');
    if (!box || !line?.textContent || Math.abs(box.scrollTop - scrolledTo.current) > 2) return;
    box.scrollTop += scrollToShow(box.getBoundingClientRect(), line.getBoundingClientRect());
    scrolledTo.current = box.scrollTop;
  }, []);
  const toTop = useCallback(() => {
    if (viewRef.current) viewRef.current.scrollTop = 0;
    scrolledTo.current = 0;
  }, []);
  useLayoutEffect(() => {
    if (view === 'ready') toTop();
    else showWords();
  }, [view, shown.kind, shown.count, showWords, toTop]);
  // A screen may clear away its own controls once the breath is running: with more room, start again from the top.
  useEffect(() => {
    const box = viewRef.current;
    if (!box) return;
    const watch = new ResizeObserver(() => {
      toTop();
      showWords();
    });
    watch.observe(box);
    return () => watch.disconnect();
  }, [showWords, toTop]);

  const showSoundLine = soundWaiting && cues.sound && view !== 'done' && view !== 'ready' && view !== 'paused';

  return (
    <div
      className={`flex h-full min-h-0 w-full flex-1 flex-col gap-3 ${props.className ?? ''}`}
      data-pacer={view}
      data-phase={view === 'breathing' ? shown.kind : undefined}
      data-still={reduced ? 'true' : undefined}
    >
      {/* Only this part gives way, and only it ever scrolls: the controls below always stay on screen. */}
      <div ref={viewRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto" data-pacer-view>
        <SwellScene ref={swell} label={sceneText} floaters={floaters} fx={fx} still={reduced}>
          <div
            role="progressbar"
            aria-label={shown.timeLeft}
            aria-valuetext={shown.timeLeft}
            className="absolute inset-x-[20px] top-[12px] h-[6px] overflow-hidden rounded-pill"
            style={{ background: 'color-mix(in srgb, var(--oh-ink) 16%, transparent)' }}
          >
            <div ref={sessionFill} className="h-full origin-left rounded-pill bg-primary" style={{ transform: 'scaleX(0)' }} />
          </div>
          {showSoundLine && (
            <p className="pointer-events-none absolute inset-x-0 top-7 text-center text-sm font-bold text-ink">{PACER_COPY.tapForSound}</p>
          )}
          {autoBegin && view === 'paused' && (
            <button type="button" aria-label={PACER_COPY.resume} className="absolute inset-0 flex items-end justify-center pb-5" onClick={resume}>
              <span className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-surface px-5 font-bold text-ink shadow-card">
                <Play size={18} strokeWidth={2.4} aria-hidden="true" />
                {PACER_COPY.resume}
              </span>
            </button>
          )}
          {autoBegin && showSoundLine && (
            <button type="button" aria-label="Turn on sound" className="absolute inset-0" onClick={() => setSoundWaiting(false)} />
          )}
        </SwellScene>

        {reduced && view !== 'ready' && view !== 'done' && (
          <div className="mx-5 h-4 shrink-0 overflow-hidden rounded-pill bg-cove-soft" data-gauge aria-hidden="true">
            <div ref={gaugeFill} className="h-full origin-left bg-cove" style={{ transform: 'scaleX(0)' }} />
          </div>
        )}

        <div className="flex min-h-[132px] shrink-0 flex-col items-center justify-center px-[16px] text-center">
          {view === 'ready' ? (
            <>
              <h2 className="font-display text-2xl leading-tight text-ink">{pattern.name}</h2>
              <BasisChip pattern={pattern} />
              <SafetyNote kind="breath" compact />
            </>
          ) : (
            <Words
              view={view}
              count={shown.count}
              words={cues.words || reduced ? phaseWords(pattern, shown.kind) : null}
              closing={closing}
              phaseFill={phaseFill}
              secondsText={secondsText}
            />
          )}
        </div>
      </div>

      {controls !== 'none' && (
        <div className="flex shrink-0 flex-col gap-1 pb-1">
          <div className="flex items-center gap-[12px]">
            {view === 'done' ? (
              <div className="min-h-14" />
            ) : live ? (
              <Button block size="lg" variant="secondary" onClick={finish}>
                {PACER_COPY.stepOut}
              </Button>
            ) : view === 'ready' ? (
              <Button block size="lg" onClick={begin}>
                {PACER_COPY.begin}
              </Button>
            ) : view === 'paused' ? (
              <Button block size="lg" icon={Play} onClick={resume}>
                {PACER_COPY.resume}
              </Button>
            ) : (
              <Button block size="lg" variant="secondary" icon={Pause} onClick={pause}>
                {PACER_COPY.pause}
              </Button>
            )}
            {controls === 'full' && view !== 'done' && (
              <IconButton label={PACER_COPY.cues} icon={SlidersHorizontal} variant="soft" size="lg" onClick={() => setSheetOpen(true)} />
            )}
          </div>
          {!live && (
            <div className="flex min-h-[48px] justify-center">
              {shown.started && view !== 'done' && (
                <Button variant="ghost" onClick={finish}>
                  {PACER_COPY.finish}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {controls === 'full' && (
        <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={PACER_COPY.cues}>
          <div className="flex flex-col gap-2 pb-2">
            <Switch label={PACER_COPY.sound} value={cues.sound} onChange={(sound) => setCues({ sound })} />
            <Switch label={PACER_COPY.vibration} value={cues.haptics} onChange={(haptics) => setCues({ haptics })} />
            <Switch label={PACER_COPY.words} value={cues.words} onChange={(words) => setCues({ words })} />
            <Slider
              label={PACER_COPY.cueVolume}
              value={Math.round(prefs.cueVolume * 100)}
              onChange={(v) => setPrefs({ cueVolume: v / 100 })}
              onCommit={(v) => calmCue('in', { haptics: false, volume: v / 100 })}
              step={5}
              formatValue={(v) => `${v}%`}
              disabled={!cues.sound}
            />
            {!live && (
              <>
                <Switch label={PACER_COPY.gentler} description={PACER_COPY.gentlerSub} value={shown.pace.gentler} onChange={(v) => setPace({ gentler: v })} />
                {hasHolds(pattern) && (
                  <Switch label={PACER_COPY.noHolds} description={PACER_COPY.noHoldsSub} value={shown.pace.skipHolds} onChange={(v) => setPace({ skipHolds: v })} />
                )}
              </>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** Solo sessions pick a closing line that varies from one float to the next. */
function soloSeed(): number {
  return Math.floor(now() / 1000);
}

function Words({
  view,
  count,
  words,
  closing,
  phaseFill,
  secondsText,
}: {
  view: PacerView;
  count: number;
  /** `null` = the words channel is off. */
  words: { word: string; sub?: string } | null;
  closing: string;
  phaseFill: React.Ref<HTMLDivElement>;
  secondsText: React.Ref<HTMLSpanElement>;
}) {
  const breathing = view === 'breathing';
  const text =
    view === 'lead-in'
      ? PACER_COPY.settle
      : view === 'waiting'
        ? PACER_COPY.startingTogether(count)
        : view === 'paused'
          ? PACER_COPY.paused
          : view === 'done'
            ? closing
            : (words?.word ?? '');
  const small = view === 'paused' || view === 'done';
  return (
    <>
      <p aria-live={view === 'waiting' ? 'off' : 'polite'} data-words data-long={text.length > 20 ? '' : undefined} className={`font-display leading-tight text-balance text-ink ${small ? 'text-xl' : 'pck-word'}`}>
        {text}
      </p>
      {view === 'lead-in' && (
        <p className="nums mt-1 font-display text-3xl text-ink-2" aria-hidden="true">
          {count}
        </p>
      )}
      {breathing && words && (
        <>
          <p className="min-h-5 text-sm text-ink-2">{words.sub ?? ''}</p>
          <div className="mt-1.5 flex w-full max-w-60 items-center gap-3" aria-hidden="true">
            <div className="h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-2">
              <div ref={phaseFill} className="h-full origin-left rounded-pill bg-cove" style={{ transform: 'scaleX(0)' }} />
            </div>
            <span ref={secondsText} data-seconds className="nums w-5 text-right font-display text-lg text-ink-2" />
          </div>
        </>
      )}
    </>
  );
}
