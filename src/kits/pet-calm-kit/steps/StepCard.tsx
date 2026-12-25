// One small step at a time. Next is never disabled: the timer is an offer, not a gate.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Button, Chip, IconButton } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { Otter } from '@/kits/pet-otter-kit';
import '../calm.css';
import { STEP_COPY } from '../copy';
import { useBreathPrefs } from '../prefs';
import type { StepCardProps, StepSegment } from '../types';
import { timelineTotalMs } from './deck';
import { STEP_ADVANCE_DELAY_MS, TimerRing } from './TimerRing';

export function StepCard(props: StepCardProps) {
  const { title, body, seconds, timeline, alt, onNext, onSkip, onBack, step, autoStart = true, autoAdvance = false } = props;
  const reduced = useReducedMotion();
  const [prefs] = useBreathPrefs();
  const cues = props.cues ?? { sound: prefs.cues.sound, haptics: prefs.cues.haptics };

  const [ownAlt, setOwnAlt] = useState(false);
  const altOn = Boolean(alt) && (props.altOn ?? ownAlt);
  const setAlt = (on: boolean) => {
    if (props.altOn === undefined) setOwnAlt(on);
    props.onAltChange?.(on);
  };

  // Callers often build the timeline inline: compare it by content so a re-render never restarts the ring.
  const spec = JSON.stringify(timeline ?? (seconds ? [{ label: '', seconds }] : []));
  const segments = useMemo(() => JSON.parse(spec) as StepSegment[], [spec]);
  const timed = timelineTotalMs(segments) > 0;
  const runKey = `${title}|${altOn ? 'alt' : 'std'}|${spec}`;

  const [finishedKey, setFinishedKey] = useState<string | null>(null);
  const finished = finishedKey === runKey;
  const next = useRef(onNext);
  next.current = onNext;
  const onFinished = useCallback(() => setFinishedKey(runKey), [runKey]);
  useEffect(() => {
    if (!finished || !autoAdvance) return;
    const t = setTimeout(() => next.current(), STEP_ADVANCE_DELAY_MS);
    return () => clearTimeout(t);
  }, [finished, autoAdvance]);

  return (
    <article className="flex w-full flex-1 flex-col gap-4" data-still={reduced ? 'true' : undefined}>
      <div className="flex flex-1 flex-col items-center gap-3 rounded-card bg-surface px-5 pt-4 pb-6 text-center shadow-card">
        {step && step.total > 0 && (
          <div className="flex w-full items-center justify-center gap-3 text-sm font-bold text-ink-2">
            {step.total <= 10 && (
              <span className="flex items-center gap-1.5" aria-hidden="true">
                {Array.from({ length: step.total }, (_, i) => (
                  <span
                    key={i}
                    className={`h-2 rounded-pill ${i === step.index ? 'w-5 bg-cove' : i < step.index ? 'w-2 bg-cove' : 'w-2 bg-surface-2 ring-1 ring-line-strong ring-inset'}`}
                  />
                ))}
              </span>
            )}
            <span className="nums">{STEP_COPY.of(step.index + 1, step.total)}</span>
          </div>
        )}
        <div aria-hidden="true" className="mt-auto">
          <Otter pose={props.otterPose ?? 'sit'} face={props.otterFace ?? 'calm'} size={96} label="" />
        </div>
        <div aria-live="polite" className="flex flex-col gap-1.5">
          <h2 className="font-display text-2xl leading-tight text-balance text-ink">{title}</h2>
          <p className="text-base leading-relaxed text-pretty text-ink-2">{altOn && alt ? alt.body : body}</p>
        </div>
        {alt && <Chip onClick={() => setAlt(!altOn)}>{altOn ? STEP_COPY.standard : alt.label}</Chip>}
        {timed && <TimerRing key={runKey} segments={segments} autoStart={autoStart} cues={cues} onFinished={onFinished} />}
        {props.children}
        <span className="mb-auto" />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onBack && <IconButton label={STEP_COPY.back} icon={ChevronLeft} variant="soft" size="lg" onClick={onBack} />}
        {onSkip && (
          <Button variant="ghost" size="lg" onClick={onSkip}>
            {STEP_COPY.skip}
          </Button>
        )}
        <div className={`min-w-0 flex-1 ${finished ? 'pck-breathe-once' : ''}`}>
          <Button block size="lg" onClick={onNext}>
            {props.nextLabel ?? STEP_COPY.next}
          </Button>
        </div>
      </div>
    </article>
  );
}
