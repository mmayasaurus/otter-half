import { useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { celebrate, haptics } from '@/core/fx';
import { cx, ProgressBar } from '@/core/ui';
import { percent, starsFor, starThresholds } from '../logic/coop';

export function Stars({ count, size = 20 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => <Star key={n} size={size} aria-hidden="true" className={cx(n <= count ? 'text-accent' : 'text-line-strong')} fill={n <= count ? 'currentColor' : 'none'} />)}
    </span>
  );
}

/** The shared score on its way to three stars; a mark for each. `loud` celebrates a star as it lights. */
export function StarMeter({ score, max, loud = false }: { score: number; max: number; loud?: boolean }) {
  const stars = starsFor(score, max);
  const before = useRef<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loud && before.current !== null && stars > before.current) {
      celebrate('stars', { count: 22, origin: box.current ?? undefined });
      haptics.success();
    }
    before.current = stars;
  }, [stars, loud]);
  const marks = starThresholds(max);
  return (
    <div ref={box} data-testid="star-meter" data-stars={stars}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <Stars count={stars} />
        <span className="nums text-sm text-ink-2"><b className="font-display text-lg text-ink">{score}</b> · {percent(score, max)}%</span>
      </div>
      <div className="relative">
        <ProgressBar value={Math.min(score, max)} max={Math.max(1, max)} label={`Shared score ${score} of ${max}`} />
        {marks.map((m, i) => <span key={i} className="absolute inset-y-0 w-0.5 bg-ink-3" style={{ left: `${(100 * m) / Math.max(1, max)}%` }} aria-hidden="true" />)}
      </div>
    </div>
  );
}
