import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { StarGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { meterView } from './logic';
import { cx, useMotion } from './parts';
import type { MeterProps } from './types';

/** How far along you two are. Drawn here because the UI kit's ProgressBar reports percentages, not `value of of`. */
export function Meter(p: MeterProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const view = meterView(p.value, p.of, p.stars);
  const stars = view.stars;
  const before = useRef(stars ?? 0);
  const [fresh, setFresh] = useState<{ from: number; to: number } | null>(null);

  useEffect(() => {
    const now = stars ?? 0;
    if (now > before.current) setFresh({ from: before.current, to: now });
    else if (now < before.current) setFresh(null);
    before.current = now;
  }, [stars]);

  return (
    <div data-stage="Meter" className="text-ink">
      <div aria-hidden="true" className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[0.9375rem] font-bold leading-snug [overflow-wrap:anywhere]">{p.label}</span>
        <span className="nums flex-none text-[0.9375rem] font-bold text-ink-2">{view.text}</span>
      </div>
      <div className="flex items-center gap-2.5">
        <div role="progressbar" aria-label={p.label} aria-valuemin={0} aria-valuemax={view.of} aria-valuenow={view.value} aria-valuetext={view.text}
          className="h-3 min-w-0 flex-1 overflow-hidden rounded-pill border border-line-strong bg-surface-2">
          <div className="h-full rounded-pill bg-primary" style={{ width: `${view.fraction * 100}%` }} />
        </div>
        {stars !== null ? (
          <span role="img" aria-label={labels.meter.stars(stars)} className="flex flex-none gap-0.5 text-shell">
            {[1, 2, 3].map((n) => (
              <span key={n} data-star={n <= stars ? 'filled' : 'outline'}
                className={cx('flex', motion && fresh && n > fresh.from && n <= fresh.to && n <= stars && 'psk-star-pop')}>
                <StarGlyph size={20} filled={n <= stars} />
              </span>
            ))}
          </span>
        ) : null}
      </div>
    </div>
  );
}
