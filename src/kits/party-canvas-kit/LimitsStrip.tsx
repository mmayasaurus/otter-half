// Canvas Kit — the 28 px row above the pad: lines left, time left, ink left. Shown only when a rule needs it.
// It has one height from the first look to the last line: the page below it must never move under a finger. That is why
// "The clock starts with your first line." stands on the blank page (PadHint) and the full bar is here from the start.
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import { cx } from '@/core/ui';
import { pulse, prefersReducedMotion } from '@/core/fx';
import { COPY } from './constants';
import { strokeCap } from './constraints';
import type { DrawConstraints, Hand } from './types';

export interface InkBarHandle {
  /** share of the budget left, 0..1 */
  set(left: number): void;
}

export function needsStrip(c: DrawConstraints | undefined): boolean {
  return !!c && (strokeCap(c) !== undefined || c.maxMs !== undefined || c.inkBudget !== undefined);
}

export function LimitsStrip({ constraints: c, strokes, running, clock, hand, ink }: {
  constraints: DrawConstraints; strokes: number; running: boolean; clock: () => number; hand: Hand; ink: Ref<InkBarHandle>;
}) {
  const cap = strokeCap(c);
  const left = cap === undefined ? 0 : Math.max(0, cap - strokes);
  return (
    <div
      data-canvas-kit="limits"
      className={cx('flex min-h-7 w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-ink-2', hand === 'left' && 'flex-row-reverse')}
    >
      {cap !== undefined && (
        // The two hidden lines are the longest texts this chip can show: its width never changes, so nothing wraps later.
        <span
          data-first={c.noLift ? COPY.noLiftChip : COPY.linesLeft(cap)}
          data-last={COPY.linesLeft(0)}
          className={cx(
            'inline-grid justify-items-center rounded-pill px-2.5 py-0.5 whitespace-nowrap transition-colors',
            'before:invisible before:h-0 before:content-[attr(data-first)] after:invisible after:h-0 after:content-[attr(data-last)]',
            left === 0 ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-ink',
          )}
        >
          {c.noLift && left > 0 ? COPY.noLiftChip : COPY.linesLeft(left)}
        </span>
      )}
      {c.maxMs !== undefined && <TimeBar maxMs={c.maxMs} running={running} clock={clock} />}
      {c.inkBudget !== undefined && <InkBar ref={ink} />}
    </div>
  );
}

function TimeBar({ maxMs, running, clock }: { maxMs: number; running: boolean; clock: () => number }) {
  const [left, setLeft] = useState(() => Math.max(0, maxMs - clock()));
  useEffect(() => {
    const read = (): void => setLeft(Math.max(0, maxMs - clock()));
    read();
    if (!running) return;
    const timer = setInterval(read, 200);
    return () => clearInterval(timer);
  }, [maxMs, running, clock]);
  const seconds = Math.ceil(left / 1000);
  const late = left <= 10_000 && maxMs > 10_000;
  return (
    <span className="flex min-w-22 flex-1 items-center gap-2" role="timer" aria-label={COPY.timeLabel}>
      <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-pill bg-surface-2 ring-1 ring-line ring-inset">
        <span
          className={cx('block h-full rounded-pill transition-[width] duration-200 ease-linear', late ? 'bg-warn' : 'bg-primary')}
          style={{ width: `${maxMs > 0 ? (left / maxMs) * 100 : 0}%` }}
        />
      </span>
      <span className={cx('nums min-w-9 text-right', late && 'text-warn')}>{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</span>
    </span>
  );
}

/** Painted through a handle so a long stroke drains it without React renders. */
function InkBar({ ref }: { ref: Ref<InkBarHandle> }) {
  const bar = useRef<HTMLSpanElement>(null);
  const level = useRef<SVGRectElement>(null);
  const bottle = useRef<SVGSVGElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const shown = useRef(1);
  useImperativeHandle(ref, () => ({
    set(value) {
      const left = Math.min(1, Math.max(0, value));
      if (bar.current) bar.current.style.width = `${left * 100}%`;
      level.current?.setAttribute('y', String(21 - left * 13));
      level.current?.setAttribute('height', String(left * 13));
      meter.current?.setAttribute('aria-valuenow', String(Math.round(left * 100)));
      if (shown.current > 0.2 && left <= 0.2 && !prefersReducedMotion()) pulse(bottle.current, { scale: 1.25 });
      shown.current = left;
    },
  }), []);
  return (
    <span
      ref={meter} role="meter" aria-label={COPY.inkLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={100}
      className="flex min-w-22 flex-1 items-center gap-1.5"
    >
      <svg ref={bottle} viewBox="0 0 24 24" className="size-6 shrink-0 text-primary" aria-hidden="true">
        <rect ref={level} x="5" y="8" width="14" height="13" fill="currentColor" opacity="0.85" />
        <path
          d="M9 3h6v3.2c0 1 .5 1.4 1.6 2.1C18.300 9.300 19 10.200 19 12v6.500a2.500 2.500 0 0 1-2.500 2.500h-9A2.500 2.500 0 0 1 5 18.500V12c0-1.800.700-2.700 2.400-3.700C8.500 7.600 9 7.200 9 6.200z"
          fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
        />
        <path d="M8.200 3h7.600" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" />
      </svg>
      <span aria-hidden="true">{COPY.inkLabel}</span>
      <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-pill bg-surface-2 ring-1 ring-line ring-inset">
        <span ref={bar} className="block h-full w-full rounded-pill bg-primary" />
      </span>
    </span>
  );
}
