// Breathe along with an echo. The rhythm is copied when it begins, so an echo that drifts off mid-way changes nothing.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Pause, Play, SlidersHorizontal } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { day, stats } from '@/core/services';
import { Button, Card, EmptyState, IconButton, Screen, Sheet, Skeleton, Switch, toast } from '@/core/ui';
import { SafetyNote, calmCue, takeLeftover, useBreathPrefs, useSession } from '@/kits/pet-calm-kit';
import { ShareDial, useShareDefault } from '@/kits/pet-cove-kit';
import type { ShareLevel } from '@/kits/pet-cove-kit';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { EchoSwell } from '../components/EchoSwell';
import type { SwellSample } from '../components/EchoSwell';
import { ECHO, MODULE } from '../constants';
import { BREATH_CLOSINGS, BREATH_COPY, BREATH_SCENES, OWN_CLOSINGS } from '../content/breath';
import { LANTERN_COPY } from '../content/lantern';
import { fill } from '../content/raft';
import { logRitual } from '../data/care';
import { clearEchoNotice, rippleBack, useEchoes } from '../data/echoes';
import type { Echo } from '../data/echoes';
import { markHeard, markRippled, useEchoPrefs, useRippled } from '../data/prefs';
import { warn } from '../data/warn';
import { breathCount, careMinutes, cycleStartMs, echoClock, echoLabel, scaleBeats, sum } from '../logic/echo';
import { pick } from '../logic/night';
import { useRitual } from '../ritual';
import { CueSwitches } from './Settings';
import { quietly, useOnce, useOtterCall } from './shared';

const RESUME = 'pet-rituals.echo';
const AHEAD_MS = 80;
const FRESH_MS = 300;
/** Begin, Pause and Resume share one spot: the second half of a double tap presses nothing. */
const TAP_GUARD_MS = 500;

export function EchoPlay({ echoId }: { echoId: string }): ReactNode {
  const { toastCare } = useRitual();
  const nav = useNav();
  const { carried } = useRitual();
  const { mine, theirs, loading } = useEchoes();
  const found = [...theirs, ...mine].find((e) => e.id === echoId);
  const [usual] = useShareDefault('calm');
  const [picked, setPicked] = useState<ShareLevel | null>(null);
  const share = picked ?? usual;
  const [run, setRun] = useState<{ echo: Echo; beats: number[]; round: number } | null>(null);
  const [{ gentler }] = useEchoPrefs();

  useOnce(() => {
    const left = takeLeftover(RESUME);
    if (!left?.counted) return;
    quietly('an earlier echo', logRitual({ kind: 'breath', refId: 'echo', label: BREATH_COPY.careAlong, minutes: left.minutes, share: usual }).then((r) => {
      toastCare(r);
      if (r) toast(BREATH_COPY.leftover);
    }));
  });

  const begin = (echo: Echo): void => {
    markHeard(echo.id);
    setRun({ echo, beats: gentler ? scaleBeats(echo.beats, ECHO.gentlerScale) : echo.beats, round: (run?.round ?? 0) + 1 });
  };
  if (run) return <Along key={run.round} echo={run.echo} beats={run.beats} share={share} alive={found !== undefined} onAgain={() => setRun({ ...run, round: run.round + 1 })} />;
  if (found) return <Ready echo={found} share={share} onShare={setPicked} onBegin={() => begin(found)} />;
  if (loading) return <Screen title={BREATH_COPY.title} back><Skeleton height={240} /></Screen>;
  return (
    <Screen title={BREATH_COPY.title} back>
      <EmptyState icon="🫧" title={BREATH_COPY.gone} body={BREATH_COPY.goneBody} action={<Button onClick={() => nav.go(`/breath${carried}`, { replace: true })}>{BREATH_COPY.back}</Button>} />
    </Screen>
  );
}

const titleOf = (echo: Echo, me: string, their: string): string => (echo.by === me ? BREATH_COPY.yourEcho : BREATH_COPY.theirEcho(their));

function Ready({ echo, share, onShare, onBegin }: { echo: Echo; share: ShareLevel; onShare(l: ShareLevel): void; onBegin(): void }): ReactNode {
  const { me, their } = useRitual();
  const [{ gentler }, setPrefs] = useEchoPrefs();
  useEffect(() => { if (echo.by !== me.id) clearEchoNotice(echo); }, [echo.by, echo.id, me.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen title={titleOf(echo, me.id, their)} back footer={<Button block size="lg" onClick={onBegin}>{BREATH_COPY.begin}</Button>}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <OtterAvatar memberId={echo.by} size={72} face="calm" ring />
          <p className="font-display text-xl text-ink">{echoLabel(echo.totalMs)} · {breathCount(echo.cycles)}</p>
        </div>
        {echo.note && <Card className="relative self-center" data-note><p className="text-center font-display text-lg break-words text-ink">{echo.note}</p></Card>}
        <SafetyNote kind="breath" compact />
        <Switch label={BREATH_COPY.gentler} description={BREATH_COPY.gentlerHint} value={gentler} onChange={(on) => setPrefs({ gentler: on })} />
        <ShareDial compact category="calm" value={share} onChange={onShare} />
      </div>
    </Screen>
  );
}

interface Turn { view: 'lead' | 'breathe'; index: number; count: number; tender: boolean; minutesLeft: number }

function Along({ echo, beats, share, alive, onAgain }: { echo: Echo; beats: number[]; share: ShareLevel; alive: boolean; onAgain(): void }): ReactNode {
  const { me, my, their, toastCare, done } = useRitual();
  const reduced = useReducedMotion();
  const [{ cues }] = useBreathPrefs();
  const [cueSheet, setCueSheet] = useState(false);
  const own = echo.by === me.id;
  const total = useMemo(() => sum(beats), [beats]);
  const frameAt = useMemo(() => echoClock(beats), [beats]);
  const [turn, setTurn] = useState<Turn>({ view: 'lead', index: -1, count: 3, tender: false, minutesLeft: total / 60_000 });

  // The echo's clock is the session's, minus lead-ins and rewinds. A stretch runs from `floor` to wherever it stops.
  const time = useRef({ skipped: ECHO.leadInMs as number, floor: 0, breathed: 0, open: true });
  const cued = useRef(-1);
  const bar = useRef<HTMLDivElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const reading = useRef({ cues });
  useEffect(() => { reading.current = { cues }; }, [cues]);

  const session = useSession({
    plannedSec: 0, countAfterSec: ECHO.countAfterSec, keepAwake: true, whenHidden: 'pause', resumeKey: RESUME,
    onFinish: () => {
      closeStretch();
      const { counted, minutes } = careMinutes(time.current.breathed);
      if (!counted) return;
      quietly('breathing along', logRitual({ kind: 'breath', refId: 'echo', label: BREATH_COPY.careAlong, minutes, share, ...(own ? {} : { together: true }) }).then(toastCare));
      if (!own) quietly('counting an echo', stats.record(MODULE, { result: 'done', mode: 'echo', vs: 'partner', score: minutes }));
    },
  });
  const live = useRef(session);
  useEffect(() => { live.current = session; }, [session]);
  const clockMs = useCallback((): number => Math.min(total, live.current.elapsedMs() - time.current.skipped), [total]);
  function closeStretch(): void {
    const t = time.current;
    if (!t.open) return;
    t.open = false;
    t.breathed += Math.max(0, clockMs() - t.floor);
  }

  const { state, start } = session;
  useOnce(start);
  // Both the button and a hidden page end the stretch.
  useEffect(() => { if (state === 'paused') closeStretch(); }); // closeStretch does nothing the second time
  useEffect(() => { if (state === 'done') calmCue('done', reading.current.cues); }, [state]);

  const swapped = useRef(performance.now());
  const swap = (press: () => void) => (): void => {
    if (performance.now() - swapped.current < TAP_GUARD_MS) return;
    swapped.current = performance.now();
    press();
  };
  const resume = (): void => {
    const t = time.current;
    const at = Math.max(t.floor, clockMs());
    t.floor = cycleStartMs(beats, at);
    t.skipped = session.elapsedMs() - t.floor + ECHO.resumeLeadInMs;
    t.open = true;
    cued.current = -1;
    setTurn((v) => ({ ...v, view: 'lead', index: -1, count: 2 }));
    session.resume();
  };

  const sample = useCallback((): SwellSample => {
    const s = live.current;
    const t = time.current;
    const at = clockMs();
    if (s.state !== 'running') return { lungs: 0, sessionProgress: s.state === 'done' ? Math.max(0, at) / total : Math.max(t.floor, at) / total };
    if (at < t.floor) {
      const count = Math.ceil((t.floor - at) / 1000);
      setTurn((v) => (v.view === 'lead' && v.count === count ? v : { ...v, view: 'lead', index: -1, count }));
      return { lungs: 0, sessionProgress: t.floor / total };
    }
    const f = frameAt(at);
    if (f.ended) {
      // Finishing re-renders: not from inside the drawing of a frame.
      queueMicrotask(() => s.stop());
      return { lungs: 0, sessionProgress: 1 };
    }
    if (cued.current !== f.index) {
      cued.current = f.index;
      if (beats[f.index] - f.phaseRemainingMs < FRESH_MS) calmCue(f.kind, reading.current.cues);
      setTurn({ view: 'breathe', index: f.index, count: 0, tender: f.index === beats.length - 1, minutesLeft: (total - at) / 60_000 });
    }
    return { lungs: f.lungs, ahead: frameAt(at + AHEAD_MS).lungs, phaseProgress: f.progress, secondsLeft: Math.ceil(f.phaseRemainingMs / 1000), sessionProgress: at / total };
  }, [beats, clockMs, frameAt, total]);
  const onFrame = useCallback((s: SwellSample) => {
    if (bar.current && s.phaseProgress !== undefined) bar.current.style.transform = `scaleX(${s.phaseProgress.toFixed(3)})`;
    if (seconds.current && s.secondsLeft !== undefined && seconds.current.textContent !== String(s.secondsLeft)) seconds.current.textContent = String(s.secondsLeft);
  }, []);

  const finished = state === 'done';
  const [ripple, setRipple] = useState(false);
  const words = cues.words || reduced;
  const breathing = state === 'running' && turn.view === 'breathe';
  const closing = pick(own ? OWN_CLOSINGS : BREATH_CLOSINGS, `${echo.id}:${day.today()}`);
  const line = finished ? closing : state === 'paused' ? BREATH_COPY.paused : turn.view === 'lead' ? BREATH_COPY.settle : words ? (turn.index % 2 === 0 ? BREATH_COPY.breatheIn : BREATH_COPY.breatheOut) : '';
  const scene = finished ? BREATH_SCENES.done : state === 'paused' ? BREATH_SCENES.paused : own ? BREATH_SCENES.own : BREATH_SCENES.along;

  return (
    <Screen title={titleOf(echo, me.id, their)} back
      footer={finished
        ? (
          <div className="flex flex-col gap-2">
            {!own && <RippleButton echo={echo} alive={alive} onSent={() => setRipple(true)} />}
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <Button className="flex-1 basis-32" size="lg" variant="ghost" onClick={onAgain}>{BREATH_COPY.once}</Button>
              <Button className="flex-1 basis-32" size="lg" onClick={done}>{BREATH_COPY.done}</Button>
            </div>
          </div>
        )
        : (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-3">
              {state === 'paused'
                ? <Button block size="lg" icon={Play} onClick={swap(resume)}>{BREATH_COPY.resume}</Button>
                : <Button block size="lg" variant="secondary" icon={Pause} onClick={swap(session.pause)}>{BREATH_COPY.pause}</Button>}
              <IconButton label={BREATH_COPY.cues} icon={SlidersHorizontal} variant="soft" size="lg" onClick={() => setCueSheet(true)} />
            </div>
            <Button block variant="ghost" onClick={session.stop}>{BREATH_COPY.finish}</Button>
          </div>
        )}>
      <div className="flex min-h-full flex-col gap-3" data-echo-view={finished ? 'done' : state === 'paused' ? 'paused' : turn.view} data-phase-index={turn.index}>
        <EchoSwell className="flex-1" sample={sample} onFrame={onFrame} label={fill(scene, { my, their })} bar={{ label: BREATH_COPY.left(Math.round(turn.minutesLeft)) }}
          left={{ memberId: me.id, face: finished ? 'content' : 'calm', pose: state === 'paused' ? 'sleep-kelp' : 'breathe' }}
          right={{ memberId: echo.by, echo: true, face: finished || turn.tender ? 'tender' : 'calm' }} flourish={ripple ? 'ripple' : finished ? 'done' : undefined} />
        <div className="flex min-h-28 shrink-0 flex-col items-center justify-center text-center">
          <p aria-live="polite" data-words className={`font-display leading-tight text-balance text-ink ${line.length > 18 ? 'text-xl' : 'text-[1.75rem]'}`}>{line}</p>
          {state === 'running' && turn.view === 'lead' && <p aria-hidden="true" className="nums mt-1 font-display text-3xl text-ink-2">{turn.count}</p>}
          {breathing && words && (
            <div className="mt-3 flex w-full max-w-60 items-center gap-3" aria-hidden="true">
              <div className="h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-2"><div ref={bar} className="h-full origin-left rounded-pill bg-cove" style={{ transform: 'scaleX(0)' }} /></div>
              <span ref={seconds} className="nums w-5 text-right font-display text-lg text-ink-2" />
            </div>
          )}
        </div>
      </div>
      <Sheet open={cueSheet} onClose={() => setCueSheet(false)} title={BREATH_COPY.cues}><CueSwitches /></Sheet>
    </Screen>
  );
}

/** One ripple per echo a day, and only while the echo still floats. */
function RippleButton({ echo, alive, onSent }: { echo: Echo; alive: boolean; onSent(): void }): ReactNode {
  const { my } = useRitual();
  const call = useOtterCall();
  const { theirs } = useEchoes();
  const rippled = useRippled();
  const [busy, setBusy] = useState(false);
  const today = day.today();
  const sent = rippled[echo.id] === today;
  if (!alive) return null;
  const send = async (): Promise<void> => {
    setBusy(true);
    try {
      if (!(await rippleBack(echo.id, my))) return;
      markRippled(echo.id, today, theirs.map((e) => e.id));
      call('coo');
      onSent();
    } catch (error) {
      warn('sending a ripple', error);
      toast(LANTERN_COPY.hiccup);
    } finally {
      setBusy(false);
    }
  };
  return <Button block size="lg" variant="secondary" disabled={sent || busy} onClick={() => void send()}>{sent ? BREATH_COPY.rippleSent : BREATH_COPY.ripple}</Button>;
}
