// The thin bar under the HUD: an anchor at the start, a mark for the second and third star, and a flash at each.
import { useEffect, useRef, useState } from 'react';
import { Anchor } from 'lucide-react';
import { haptics, semitones, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import type { LevelDef } from '@/kits/arcade-seaglass-kit';
import { starMarks } from '../../logic/stars';
import { StarIcon, fmt } from '../bits';

export function StarMeter({ level, score, cleared, calm }: { level: Pick<LevelDef, 'stars'>; score: number; cleared: boolean; calm: boolean }) {
  const { two, three, full } = starMarks(level);
  const passed = (score >= two ? 1 : 0) + (score >= three ? 1 : 0);
  const before = useRef(passed);
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    const was = before.current;
    before.current = passed;
    if (passed <= was) { if (passed < was) setFlash(0); return undefined; }
    sfx.tone(523 * semitones(passed * 4), 0.22);
    haptics.light();
    setFlash(passed);
    const timer = setTimeout(() => setFlash(0), 700);
    return () => clearTimeout(timer);
  }, [passed]);

  const mark = (at: number, n: number) => (
    <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${(at / full) * 100}%` }}>
      <span className={cx('block', !calm && 'transition-transform duration-300 ease-squish', flash >= n && !calm && 'scale-150')}>
        <StarIcon on={score >= at} size={22} />
      </span>
    </span>
  );
  return (
    <div
      role="img" data-testid="sgv-stars"
      aria-label={`${fmt(score)} points. Second star at ${fmt(two)}, third at ${fmt(three)}.`}
      className="flex items-center gap-2 px-1"
    >
      {cleared ? <StarIcon on size={22} /> : <Anchor size={18} strokeWidth={2.6} className="flex-none text-ink-2" aria-hidden="true" />}
      <span className="relative h-2.5 min-w-0 flex-1 rounded-pill bg-surface-2">
        <span
          className={cx('absolute inset-y-0 left-0 rounded-pill bg-shell', !calm && 'transition-[width] duration-500 ease-glide')}
          style={{ width: `${Math.min(100, (score / full) * 100)}%` }}
        />
        {mark(two, 1)}
        {mark(three, 2)}
      </span>
    </div>
  );
}
