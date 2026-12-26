import { useEffect, useRef, useState } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { copy } from './copy';
import { createExpiry, useServerCountdown } from './countdown';
import { buzz } from './fx';
import { FloatingOtter, Hourglass, PauseGlyph } from './glyphs';
import './play.css';

export interface RoundTimerProps {
  /** server ms */
  endsAt: number;
  /** seconds left when the warning starts; default 10 */
  warnAt?: number;
  /** exactly once per endsAt value; never while calm or paused */
  onExpire: () => void;
  /** no clock, a "Done" button instead */
  calm?: boolean;
  onFinish?: () => void;
  /** enables the tide bar (fraction left) */
  totalMs?: number;
  /** freezes the display; the feature shifts `endsAt` */
  paused?: boolean;
  size?: 'sm' | 'md';
  label?: string;
}

export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The milestone to read out when the display goes from `before` to `after` seconds. */
export function timerCall(before: number, after: number): string | null {
  if (before > 0 && after === 0) return copy.timer.up;
  for (const mark of [10, 30, 60]) if (before > mark && after <= mark) return mark === 60 ? copy.timer.minute : copy.timer.seconds(mark);
  return null;
}

/** The tide going out on a round. In calm mode, an otter who does not own a watch. */
export function RoundTimer({ endsAt, warnAt = 10, onExpire, calm, onFinish, totalMs, paused, size = 'md', label = copy.timer.label }: RoundTimerProps) {
  const still = useReducedMotion();
  const { remainingMs, seconds } = useServerCountdown(calm ? null : endsAt, { paused });
  const [heard, setHeard] = useState('');
  const expiry = useRef(createExpiry());
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });

  const armed = !calm && !paused;
  useEffect(() => {
    if (!expiry.current(endsAt, remainingMs, armed)) return;
    sfx.play('whoosh');
    setHeard(copy.timer.up);
    expire.current();
  }, [endsAt, remainingMs, armed]);

  const before = useRef({ endsAt, seconds });
  useEffect(() => {
    const last = before.current;
    before.current = { endsAt, seconds };
    if (!armed || last.endsAt !== endsAt || last.seconds === seconds) return;
    const call = timerCall(last.seconds, seconds);
    if (call) setHeard(call);
    if (seconds > 0 && seconds <= warnAt) {
      sfx.play('tick', { volume: 0.4 });
      if (seconds <= 3) buzz('light');
    }
  }, [endsAt, seconds, armed, warnAt]);

  if (calm) {
    return (
      <div className="inline-flex items-center gap-3" data-still={still ? 'true' : undefined}>
        <span className="inline-flex items-center gap-2 font-bold text-ink-2">
          <FloatingOtter className="wpk-bob text-ink-2" />
          {copy.timer.noClock}
        </span>
        {onFinish && <Button variant="secondary" className="min-h-11" onClick={onFinish}>{copy.timer.done}</Button>}
      </div>
    );
  }

  const warn = !paused && seconds <= warnAt;
  const left = still ? seconds * 1000 : remainingMs;
  const fraction = totalMs ? Math.min(1, Math.max(0, left / totalMs)) : 0;
  return (
    <div
      role="timer"
      aria-label={label}
      className="wpk-timer"
      data-size={size}
      data-warn={warn ? 'true' : undefined}
      data-still={still ? 'true' : undefined}
      style={totalMs ? { width: '100%' } : undefined}
    >
      {totalMs !== undefined && fraction > 0 && (
        <span className="wpk-water" style={{ transform: `translateX(${(fraction - 1) * 100}%)` }} aria-hidden="true">
          <svg viewBox="0 0 9 36" preserveAspectRatio="none"><path d="M0 0H4C9 6 9 9 4 15 -1 21 9 26 4 36H0Z" fill="currentColor" /></svg>
        </span>
      )}
      <span className="wpk-timer__text inline-flex items-center gap-1.5">
        {paused ? <PauseGlyph size={size === 'sm' ? 13 : 16} /> : warn && <Hourglass size={size === 'sm' ? 15 : 18} />}
        <span>{clockText(seconds)}</span>
        {paused && <span className="sr-only">{copy.timer.paused}</span>}
      </span>
      <span className="sr-only" aria-live="polite">{heard}</span>
    </div>
  );
}
