// Leave an echo: breathe, let the thumb keep the time, and tuck the rhythm away for the other otter. Nothing but
// the rhythm is ever stored.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, Chip, EmptyState, Screen, confirmDialog, promptDialog, toast } from '@/core/ui';
import { SafetyNote, useWakeLock } from '@/kits/pet-calm-kit';
import { useShareDefault } from '@/kits/pet-cove-kit';
import { EchoSwell } from '../components/EchoSwell';
import type { SwellSample } from '../components/EchoSwell';
import { ThumbPad } from '../components/ThumbPad';
import { follow } from '../components/swell';
import { ECHO, keepRule } from '../constants';
import { BREATH_COPY, BREATH_SCENES, NOTE_CHIPS } from '../content/breath';
import { fill } from '../content/raft';
import { logRitual } from '../data/care';
import { saveEcho, useEchoes } from '../data/echoes';
import { useEchoPrefs } from '../data/prefs';
import { warn } from '../data/warn';
import { breathCount, buildBeats, careMinutes, echoClock, echoLabel, isKeepable, normaliseBeats, pushEvent, recordingEnd, sum } from '../logic/echo';
import type { ThumbEvent } from '../logic/echo';
import { useRitual } from '../ritual';
import { ThumbChoice } from './Settings';
import { TwoButtons, quietly } from './shared';

type Stage = 'intro' | 'recording' | 'review' | 'sigh';
interface Note { id?: string; text: string }
const STILL = (): SwellSample => ({ lungs: 0 });
const BUBBLE_MS = 950;

export function EchoRecord(): ReactNode {
  const { fast, toastCare, done } = useRitual();
  const [usual] = useShareDefault('calm');
  const [stage, setStage] = useState<Stage>('intro');
  const [beats, setBeats] = useState<number[]>([]);
  /** Milliseconds breathed and not logged yet. */
  const owed = useRef(0);

  const log = useCallback((kept: boolean) => {
    const { counted, minutes } = careMinutes(owed.current);
    owed.current = 0;
    if (!counted) return;
    quietly('an echo', logRitual({
      kind: 'breath', refId: 'echo-record', label: kept ? BREATH_COPY.careLeft : BREATH_COPY.careSlow, minutes, share: kept ? 'full' : usual,
    }).then(toastCare));
  }, [toastCare, usual]);
  // Walking away with an echo in hand lets it go; the breathing still counts.
  const last = useRef(log);
  useEffect(() => { last.current = log; }, [log]);
  useEffect(() => () => last.current(false), []);

  const finished = useCallback((events: readonly ThumbEvent[], endMs: number, keep = true): void => {
    const ms = events.length ? Math.max(0, endMs - events[0].at) : 0;
    owed.current = ms;
    const rule = keepRule(fast);
    const made = normaliseBeats(buildBeats(events, endMs));
    if (keep && ms >= rule.minRecordMs && isKeepable(made, rule)) {
      setBeats(made);
      setStage('review');
    } else {
      log(false);
      // Let go on purpose: back to the start without a remark.
      setStage(keep ? 'sigh' : 'intro');
    }
  }, [fast, log]);

  const breathed = useCallback((ms: number): void => { owed.current = ms; }, []);

  if (stage === 'recording') return <Recording onFinish={finished} onBreathed={breathed} />;
  if (stage === 'review') return <Review beats={beats} onKept={() => log(true)} onLetGo={() => { log(false); setStage('intro'); }} />;
  if (stage === 'sigh') {
    return (
      <Screen title={BREATH_COPY.recordTitle} back footer={<TwoButtons quiet={BREATH_COPY.done} onQuiet={done} main={BREATH_COPY.again} onMain={() => setStage('intro')} />}>
        <EmptyState icon="🫧" title={BREATH_COPY.sighTitle} body={BREATH_COPY.sigh} />
      </Screen>
    );
  }
  return <Intro onBegin={() => setStage('recording')} />;
}

function Intro({ onBegin }: { onBegin(): void }): ReactNode {
  const { me, my } = useRitual();
  const [{ input }] = useEchoPrefs();
  return (
    <Screen title={BREATH_COPY.recordTitle} back footer={<Button block size="lg" onClick={onBegin}>{BREATH_COPY.begin}</Button>}>
      <div className="flex min-h-full flex-col gap-4">
        <EchoSwell className="flex-1" sample={STILL} left={{ memberId: me.id }} label={fill(BREATH_SCENES.still, { my })} />
        <p className="text-ink">{BREATH_COPY.recordIntro}</p>
        <div className="flex flex-col gap-2">
          <ThumbChoice />
          <p className="min-h-12 text-ink-2">{input === 'hold' ? BREATH_COPY.holdHow : BREATH_COPY.tapHow}</p>
        </div>
        <SafetyNote kind="breath" compact />
      </div>
    </Screen>
  );
}

interface RecordingProps {
  onFinish(events: readonly ThumbEvent[], endMs: number, keep?: boolean): void;
  /** How long this breathing has gone on, told as it goes: the phone's own back button gives no other chance. */
  onBreathed(ms: number): void;
}
function Recording({ onFinish, onBreathed }: RecordingProps): ReactNode {
  const { me, my, fast } = useRitual();
  const nav = useNav();
  const [{ input }] = useEchoPrefs();
  const minimum = keepRule(fast).minRecordMs;
  const events = useRef<readonly ThumbEvent[]>([]);
  const [started, setStarted] = useState(false);
  const [enough, setEnough] = useState(false);
  const [breaths, setBreaths] = useState(0);
  const over = useRef(false);
  const asking = useRef(false);
  const water = useRef({ lungs: 0, at: performance.now() });
  useWakeLock(true);

  const finish = useCallback((endMs: number, keep = true) => {
    if (over.current) return;
    over.current = true;
    onFinish(events.current, endMs, keep);
  }, [onFinish]);
  const accept = useCallback((next: ThumbEvent) => {
    if (over.current) return;
    const list = pushEvent(events.current, next);
    if (list === events.current) return;
    events.current = list;
    haptics.light();
    setStarted(true);
    if (next.k === 'in') setBreaths((list.length - 1) / 2);
    const end = recordingEnd(list, next.at);
    if (end !== null) finish(end);
  }, [finish]);
  const onIn = useCallback((at: number) => accept({ k: 'in', at }), [accept]);
  const onOut = useCallback((at: number) => accept({ k: 'out', at }), [accept]);

  useEffect(() => {
    const check = (): void => {
      const first = events.current[0];
      if (!first || over.current) return;
      const at = now();
      setEnough(at - first.at >= minimum);
      onBreathed(at - first.at);
      const end = recordingEnd(events.current, at);
      if (end !== null && !asking.current) finish(end);
    };
    const hidden = (): void => { if (document.visibilityState === 'hidden' && events.current.length) finish(now()); };
    const timer = setInterval(check, 200);
    document.addEventListener('visibilitychange', hidden);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', hidden); };
  }, [finish, minimum, onBreathed]);

  const sample = useCallback((): SwellSample => {
    const t = performance.now();
    const list = events.current;
    const w = water.current;
    w.lungs = follow(w.lungs, list[list.length - 1]?.k === 'in' ? 1 : 0, t - w.at);
    w.at = t;
    return { lungs: w.lungs, sessionProgress: list.length ? (now() - list[0].at) / ECHO.maxRecordMs : 0 };
  }, []);

  /** Leaves without keeping anything. What was breathed until now still counts. */
  const letGo = async (then: () => void): Promise<void> => {
    const endMs = now();
    if (enough) {
      asking.current = true;
      const yes = await confirmDialog({ title: BREATH_COPY.dropAsk, body: BREATH_COPY.dropBody, confirmLabel: BREATH_COPY.letGo, cancelLabel: BREATH_COPY.carryOn });
      asking.current = false;
      if (!yes) return;
    }
    finish(endMs, false);
    then();
  };

  return (
    <Screen title={BREATH_COPY.recordTitle} back={() => void letGo(nav.back)}
      footer={(
        <div className="flex flex-col gap-1">
          {enough
            ? <Button block size="lg" onClick={() => finish(now())}>{BREATH_COPY.finishKeep}</Button>
            : <Button block size="lg" variant="ghost" disabled={!started} onClick={() => finish(now())}>{BREATH_COPY.finish}</Button>}
          <Button block variant="ghost" onClick={() => void letGo(() => undefined)}>{BREATH_COPY.letGo}</Button>
        </div>
      )}>
      <div className="@container flex min-h-full flex-col gap-3" data-recording={started ? 'on' : 'waiting'}>
        <EchoSwell className="flex-1" sample={sample} left={{ memberId: me.id }} label={fill(BREATH_SCENES.recording, { my })} rings={breaths}
          bar={{ label: BREATH_COPY.progress, notch: ECHO.minRecordMs / ECHO.maxRecordMs }} />
        {/* With large text the words go below the pad: what the thumb needs has to be in view. */}
        <div className="text-center @max-[16rem]:order-last">
          <p role="status" className="text-ink-2">{!started ? BREATH_COPY.start : enough ? BREATH_COPY.after : BREATH_COPY.before}</p>
          <p className="nums min-h-7 font-display text-lg text-ink" data-breaths={breaths}>{breaths > 0 ? breathCount(breaths) : ''}</p>
        </div>
        <div className="flex justify-center pb-1"><ThumbPad mode={input} onIn={onIn} onOut={onOut} /></div>
      </div>
    </Screen>
  );
}

function Review({ beats, onKept, onLetGo }: { beats: number[]; onKept(): void; onLetGo(): void }): ReactNode {
  const nav = useNav();
  const { me, partner, my, their, carried } = useRitual();
  const { mine } = useEchoes();
  const [{ input }] = useEchoPrefs();
  const reduced = useReducedMotion();
  const [note, setNote] = useState<Note | null>(null);
  const [stage, setStage] = useState<'open' | 'saving' | 'gone'>('open');
  const from = useRef(performance.now() + 500);
  const [clock] = useState(() => echoClock(beats.slice(0, 4)));
  const sample = useCallback((): SwellSample => ({ lungs: clock(performance.now() - from.current).lungs }), [clock]);

  const ownWords = async (): Promise<void> => {
    const text = (await promptDialog({ title: BREATH_COPY.ownTitle, label: BREATH_COPY.ownLabel, maxLength: ECHO.noteMax, initialValue: note && !note.id ? note.text : '' }))?.replace(/\s+/g, ' ').trim();
    if (text) setNote({ text: text.slice(0, ECHO.noteMax) });
  };
  const keep = async (): Promise<void> => {
    setStage('saving');
    try {
      await saveEcho({ beats, input, note: note?.text, noteId: note?.id }, { me: me.id, otter: my, mine, paired: partner !== null });
    } catch (error) {
      warn('keeping an echo', error);
      toast(BREATH_COPY.saveFailed);
      setStage('open');
      return;
    }
    onKept();
    sfx.play('whoosh', { volume: 0.4 });
    setStage('gone');
    setTimeout(() => {
      toast(partner ? BREATH_COPY.saved(their) : BREATH_COPY.savedAlone, { icon: '🫧' });
      nav.go(`/breath${carried}`, { replace: true });
    }, reduced ? 0 : BUBBLE_MS);
  };

  const own = note && !note.id ? note.text : null;
  return (
    <Screen title={BREATH_COPY.yourEcho} back
      footer={<TwoButtons quiet={BREATH_COPY.letGo} onQuiet={onLetGo} main={partner ? BREATH_COPY.leaveFor(their) : BREATH_COPY.keep} onMain={() => void keep()} disabled={stage !== 'open'} />}>
      <div className="flex min-h-full flex-col gap-4" data-review>
        <EchoSwell className="flex-1" sample={sample} left={{ memberId: me.id, ...(stage === 'gone' ? { pose: 'wave', face: 'happy' } : {}) }}
          label={fill(BREATH_SCENES.preview, { my })} flourish={stage === 'gone' ? 'bubble' : undefined} />
        <p className="text-center font-display text-xl text-ink">{echoLabel(sum(beats))} · {breathCount(beats.length / 2)}</p>
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-lg text-ink">{BREATH_COPY.noteTitle}</h2>
          <div className="flex flex-wrap gap-2">
            {NOTE_CHIPS.map((c) => <Chip key={c.id} selected={note?.id === c.id} onClick={() => setNote(note?.id === c.id ? null : c)}>{c.text}</Chip>)}
            <Chip selected={own !== null} onClick={() => void ownWords()} onRemove={own ? () => setNote(null) : undefined}>{own ?? BREATH_COPY.ownWords}</Chip>
          </div>
        </section>
        {mine.length >= ECHO.perRecorder && <p className="text-sm text-ink-2">{BREATH_COPY.makesRoom}</p>}
      </div>
    </Screen>
  );
}
