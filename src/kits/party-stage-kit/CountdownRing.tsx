import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { countdownAnnouncement } from './a11y';
import { HourglassGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { countdownView } from './logic';
import { cx, SrOnly, useMotion } from './parts';
import type { CountdownRingProps } from './types';

const R = 42;
const C = 2 * Math.PI * R;

/** A ring that empties clockwise from the top. The caller owns the clock; this keeps no time of its own. */
export function CountdownRing(p: CountdownRingProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const calm = p.calm === true;
  const view = countdownView(p.ms, p.total);
  const urgent = view.urgent && !calm;
  const size = p.size !== undefined && Number.isFinite(p.size) && p.size > 0 ? p.size : 56;
  const [said, setSaid] = useState('');
  const previous = useRef(p.ms);

  useEffect(() => {
    const prev = previous.current;
    previous.current = p.ms;
    if (calm) return;
    const next = countdownAnnouncement(prev, p.ms, labels);
    if (next) setSaid(next);
    else if (p.ms > prev) setSaid(''); // a new round: the same words may be said again
  }, [p.ms, calm, labels]);

  return (
    <span data-stage="CountdownRing" data-calm={calm} data-urgent={urgent} className="inline-flex flex-none">
      <span role="timer" className={cx('relative inline-flex items-center justify-center', urgent && motion && p.ms > 0 && 'psk-pulse')}
        style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}>
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className="absolute inset-0 h-full w-full" fill="none">
          <circle cx="50" cy="50" r={R} strokeWidth={calm ? 8 : 10} className={calm ? 'stroke-surface-2' : 'stroke-line'} />
          {/* Mirrored, so the drawn arc runs from the top anticlockwise and the gap opens clockwise. */}
          <circle cx="50" cy="50" r={R} strokeWidth={calm ? 8 : 10} strokeLinecap={view.fraction > 0 ? 'round' : 'butt'}
            strokeDasharray={C} strokeDashoffset={C * (1 - view.fraction)} transform="rotate(-90 50 50) translate(0 100) scale(1 -1)"
            className={cx(calm ? 'stroke-primary-soft' : urgent ? 'stroke-warn' : 'stroke-primary', motion && 'psk-ring-ease')}
            style={{ opacity: view.fraction > 0 ? 1 : 0 }} />
        </svg>
        {calm ? null : (
          <span className={cx('nums relative flex items-center justify-center gap-px font-display leading-none text-ink', urgent ? 'font-black' : 'font-semibold')}
            style={{ fontSize: `${(size * 0.36) / 16}rem` }}>
            {urgent ? <HourglassGlyph size={Math.round(size * 0.24)} className="text-warn" /> : null}
            <span data-seconds="">{view.seconds}</span>
          </span>
        )}
      </span>
      {calm ? null : <SrOnly live="polite">{said}</SrOnly>}
    </span>
  );
}
