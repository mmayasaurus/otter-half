// The step timer: an offer, not a gate. Time comes from a session, so a hidden page simply waits.
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import '../calm.css';
import { STEP_COPY } from '../copy';
import { calmCue } from '../cue';
import { useSession } from '../session/useSession';
import type { StepSegment } from '../types';
import { timelineAt, timelineTotalMs } from './deck';

export const STEP_START_DELAY_MS = 800;
export const STEP_ADVANCE_DELAY_MS = 800;

const SIZE = 148;
const R = 64;
const LENGTH = 2 * Math.PI * R;

export interface TimerRingProps {
  segments: StepSegment[];
  autoStart: boolean;
  cues: { sound: boolean; haptics: boolean };
  /** The last segment has ended. */
  onFinished(): void;
}

/** Give it a new `key` to restart it from the first segment. */
export function TimerRing({ segments, autoStart, cues, onFinished }: TimerRingProps) {
  const reduced = useReducedMotion();
  const arc = useRef<SVGCircleElement>(null);
  const cued = useRef(-1);
  const latest = useRef({ cues, onFinished });
  latest.current = { cues, onFinished };

  const session = useSession({
    plannedSec: timelineTotalMs(segments) / 1000,
    countAfterSec: 0,
    whenHidden: 'pause',
    onFinish: (s) => {
      if (s.endedBy !== 'finished') return;
      calmCue('tick', latest.current.cues);
      latest.current.onFinished();
    },
  });
  const { state, start, pause, resume, elapsedMs } = session;
  const [at, setAt] = useState(() => timelineAt(segments, 0));

  useEffect(() => {
    if (!autoStart) return;
    const t = setTimeout(start, STEP_START_DELAY_MS);
    return () => clearTimeout(t);
  }, [autoStart, start]);

  useEffect(() => {
    const draw = () => {
      const pos = timelineAt(segments, state === 'idle' ? 0 : elapsedMs());
      arc.current?.setAttribute('stroke-dashoffset', String(LENGTH * (1 - (state === 'done' ? 1 : pos.progress))));
      setAt((prev) => (prev.segment === pos.segment && prev.secondsLeft === pos.secondsLeft && prev.finished === pos.finished ? prev : pos));
      if (state === 'running' && !pos.finished && pos.segment !== cued.current) {
        cued.current = pos.segment;
        const cue = segments[pos.segment]?.cue;
        if (cue) calmCue(cue, latest.current.cues);
      }
    };
    draw();
    if (state !== 'running') return;
    let raf = requestAnimationFrame(function loop() {
      draw();
      raf = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, [state, segments, elapsedMs]);

  const done = state === 'done';
  const label = segments[at.segment]?.label ?? '';
  const spoken = done ? STEP_COPY.timerDone : `${label ? `${label}, ` : ''}${at.secondsLeft} ${at.secondsLeft === 1 ? 'second' : 'seconds'} left`;

  return (
    <div className="relative mx-auto" style={{ width: SIZE, height: SIZE }} data-timer={state} data-still={reduced ? 'true' : undefined}>
      <div role="timer" aria-label={spoken} className="absolute inset-0 grid place-items-center">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--oh-cove-soft)" strokeWidth="11" />
          <circle
            ref={arc}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="var(--oh-cove)"
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH}
            opacity={at.segment === 0 && state === 'idle' ? 0 : 1}
          />
        </svg>
        <div className="relative flex max-w-24 flex-col items-center text-center" aria-hidden="true">
          {done ? (
            <svg width="52" height="52" viewBox="0 0 52 52">
              <path className="pck-check" d="M14 27l8.5 8.5L39 18" fill="none" stroke="var(--oh-cove)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <>
              {label && <span className="text-sm leading-tight font-bold text-ink-2">{label}</span>}
              <span className="nums font-display text-4xl leading-none text-ink">{at.secondsLeft}</span>
              {(state === 'paused' || (state === 'idle' && !autoStart)) && <Play size={17} fill="currentColor" className="mt-1 text-cove" />}
            </>
          )}
        </div>
      </div>
      {!done && (
        <button
          type="button"
          className="absolute inset-0 rounded-pill"
          aria-label={state === 'running' ? STEP_COPY.pauseTimer : STEP_COPY.startTimer}
          onClick={() => (state === 'running' ? pause() : state === 'paused' ? resume() : start())}
        />
      )}
    </div>
  );
}
