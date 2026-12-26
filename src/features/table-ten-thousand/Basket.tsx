// The basket: how much is in it, what the pick would add, and how rough the next roll would be.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement, type Ref } from 'react';
import { cx } from '@/core/ui';
import { BASKET, fmt } from './content';
import { BUST_CHANCE } from './rules';

/** Empty, a little, a good haul, creaking. */
export const fillLevel = (points: number): 0 | 1 | 2 | 3 => (points <= 0 ? 0 : points < 300 ? 1 : points < 1000 ? 2 : 3);
export const percentOf = (dice: number): number => Math.round(BUST_CHANCE[dice]! * 100);

/** What peeks over the rim, back row first. */
const HAUL = [
  { x: 23, y: 25, r: 6.5, level: 1, tone: 'fill-shell' }, { x: 39, y: 25, r: 7, level: 1, tone: 'fill-accent' },
  { x: 31, y: 20, r: 7.5, level: 2, tone: 'fill-pearl' }, { x: 17, y: 21, r: 5.5, level: 2, tone: 'fill-accent' }, { x: 46, y: 21, r: 5.5, level: 2, tone: 'fill-shell' },
  { x: 24, y: 13, r: 6, level: 3, tone: 'fill-shell' }, { x: 38, y: 12, r: 6.5, level: 3, tone: 'fill-accent' }, { x: 31, y: 6.5, r: 5, level: 3, tone: 'fill-pearl' },
] as const;

export function BasketArt({ level, size = 60, ref }: { level: number; size?: number; ref?: Ref<SVGSVGElement> }): ReactElement {
  return (
    <svg ref={ref} viewBox="0 0 62 62" width={size} height={size} aria-hidden="true" className="block shrink-0 overflow-visible" data-fill={level}>
      <path d="M10 28C12 -4 50 -4 52 28" fill="none" className="stroke-ink-3" strokeWidth="3" strokeLinecap="round" />
      {[...HAUL].reverse().map((h) => (
        <circle
          key={`${h.x}-${h.y}`} cx={h.x} cy={h.y} r={h.r} className={cx(h.tone, 'stroke-surface transition-opacity duration-200')} strokeWidth="1.5"
          opacity={level >= h.level ? 1 : 0}
        />
      ))}
      <path d="M8 28H54L49 54Q48 58 44 58H18Q14 58 13 54Z" className="fill-shell-soft stroke-ink-2" strokeWidth="2.5" strokeLinejoin="round" />
      <g fill="none" className="stroke-ink-3" strokeWidth="1.8" strokeLinecap="round">
        <path d="M11 38Q16 34 21 38T31 38T41 38T51 38" />
        <path d="M12.5 47Q17 43 21.5 47T31 47T40.5 47T49.5 47" />
      </g>
      <rect x="5" y="24.5" width="52" height="7" rx="3.5" className="fill-shell-soft stroke-ink-2" strokeWidth="2.5" />
    </svg>
  );
}

/** A little stretch of sea, higher the fewer dice are left. */
function SeaLine({ dice }: { dice: number }): ReactElement {
  const h = (7 - dice) * 1.1;
  return (
    <svg viewBox="0 0 30 16" width="30" height="16" aria-hidden="true" className="shrink-0 text-primary">
      <path d={`M1 9Q4.5 ${9 - h * 1.6} 8 9T15 9T22 9T29 9`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Counts from what is on show to the new value. */
function useCount(value: number, ms: number): number {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    const from = at.current;
    if (from === value) return;
    if (ms <= 0) {
      at.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / ms);
      at.current = t < 1 ? Math.round((from + (value - from) * (1 - (1 - t) ** 3)) / 10) * 10 : value;
      setShown(at.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return ms <= 0 ? value : shown;
}

export interface BasketProps {
  total: number;
  line: string;
  /** The line asks for more before a bank is allowed. */
  short?: boolean;
  /** Dice of the next roll; null when there is nothing to say about one yet. */
  next: { dice: number; all: boolean } | null;
  percent: boolean;
  /** A wave is crossing. */
  wave?: boolean;
  /** The Tide's hint is to bank. */
  hinted?: boolean;
  glow?: boolean;
  /** Length of the count and of the wave; 0 for none. */
  ms: number;
  art?: Ref<SVGSVGElement>;
  box?: Ref<HTMLDivElement>;
}

export function Basket({ total, line, short, next, percent, wave, hinted, glow, ms, art, box }: BasketProps): ReactElement {
  const shown = useCount(total, ms);
  return (
    <div
      ref={box} data-basket={total}
      className={cx(
        'relative flex min-h-[84px] items-center gap-3 overflow-hidden rounded-card border bg-surface px-3 py-2 transition-shadow',
        hinted ? 'border-dashed border-primary ring-4 ring-primary-soft' : glow ? 'border-shell ring-4 ring-shell-soft' : 'border-line',
      )}
    >
      <BasketArt ref={art} level={fillLevel(shown)} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5" aria-hidden="true">
          <span className="nums font-display text-3xl leading-9 font-bold">{fmt(shown)}</span>
          <span className={cx('min-w-0 text-sm leading-5', short ? 'font-semibold text-ink' : 'text-ink-2')} data-breakdown>{line}</span>
        </div>
        <div className="flex min-h-5 flex-wrap items-center gap-x-1.5 text-sm leading-5" aria-hidden="true" data-sea={next?.dice}>
          {next && (
            <>
              <SeaLine dice={next.dice} />
              <span className="text-ink-2">{BASKET.left(next.dice, next.all)}</span>
              <span className="nums font-bold" title={BASKET.seaHint}>{BASKET.sea(next.dice, percent ? percentOf(next.dice) : null)}</span>
            </>
          )}
        </div>
      </div>
      {wave && ms > 0 && (
        <svg viewBox="0 0 320 84" preserveAspectRatio="none" aria-hidden="true" className="tt-wave pointer-events-none absolute inset-0 size-full text-primary" style={{ '--tt-ms': `${ms}ms` } as CSSProperties} data-wave>
          <path d="M0 52Q20 20 44 40T92 38T140 38T188 38T236 38T284 38Q306 30 320 52V84H0Z" fill="currentColor" opacity="0.32" />
          <path d="M0 52Q20 20 44 40T92 38T140 38T188 38T236 38T284 38Q306 30 320 52" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

/** "Basket 200. Three dice left, rough, 28 percent." */
export const basketAloud = (total: number, next: { dice: number; all: boolean }, percent: boolean): string =>
  BASKET.aloud(total, next.dice, next.all, percent ? percentOf(next.dice) : null);

